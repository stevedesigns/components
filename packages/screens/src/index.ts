// Screen compiler for host design systems.
//
// The flow generator in @components/compiler owns a closed component set
// (@expo/ui archetypes). Real apps already have a design system. This
// package generates screens *in the host's vocabulary*: a screen spec names
// host components, binds their props to the view model, routes callbacks to
// the host's action channel, and the compiler emits ordinary TSX that the
// host's own tsc, tests and lint check.
//
// Specs are code. A spec module default-exports `(h) => ScreenSpecFile`, so
// it needs no import from this repo and may define its own helpers on top
// of `h` (an app's recurring intro, footer or error line).

/** A TypeScript expression, emitted verbatim. `m` is the narrowed view model. */
export type Expr = { $: string };
/** An i18n message: emitted as t(key, { defaultValue }). */
export type Msg = { msg: string; fallback: string };
/** A callback that sends an action on the host channel; `withValue` forwards the callback's first argument. */
export type Act = { act: string; withValue?: boolean };
/** A value chosen by an expression: `{ pick: "m.mode", cases: { login: ..., signup: ... } }`. */
export type Pick = { pick: string; cases: Record<string, Prop> };
export type Prop = string | number | boolean | Expr | Msg | Act | Pick | Node | Node[];

export type El = { k: "el"; c: string; props: Record<string, Prop>; children: Node[] };
export type When = { k: "when"; cond: string; then: Node; else?: Node | undefined };
export type Txt = { k: "text"; value: Prop };
export type Node = El | When | Txt;

export type ScreenSpec = {
  /** The view-model `state` this screen renders. */
  state: string;
  /** Exported component name. */
  name: string;
  /** Local derived values: `{ locked: "m.busy || m.resending" }`. */
  let?: Record<string, string>;
  /** The root element; usually the host's page shell. */
  root: Node;
};

export type ScreenSpecFile = {
  /** Module header: imports the generated file needs (host components, helpers). */
  imports: string[];
  /** The view-model union type and where it comes from. */
  model: { type: string; from: string };
  /** Props every screen receives besides the narrowed model. */
  props: Record<string, string>;
  /** i18n namespaces for useTranslation. */
  namespaces: string[];
  /** The host's action vocabulary; every callback must name one of these. */
  actions?: string[];
  screens: ScreenSpec[];
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNode = (v: unknown): v is Node => isObj(v) && (v.k === "el" || v.k === "when" || v.k === "text");

/** Authoring helpers handed to a spec module. */
export const helpers = {
  $: (code: string): Expr => ({ $: code }),
  msg: (key: string, fallback: string): Msg => ({ msg: key, fallback }),
  on: (act: string): Act => ({ act }),
  onValue: (act: string): Act => ({ act, withValue: true }),
  pick: (on: string, cases: Record<string, Prop>): Pick => ({ pick: on, cases }),
  el: (c: string, props: Record<string, Prop> = {}, ...children: (Node | false | null | undefined)[]): El => ({
    k: "el",
    c,
    props,
    children: children.filter((x): x is Node => isNode(x)),
  }),
  when: (cond: string, then: Node, otherwise?: Node): When => ({ k: "when", cond, then, else: otherwise }),
  text: (value: Prop): Txt => ({ k: "text", value }),
  screen: (s: ScreenSpec): ScreenSpec => s,
};
export type Helpers = typeof helpers;

// ---------------------------------------------------------------------------
// Validation: everything an agent can get wrong before tsc sees the output.
// ---------------------------------------------------------------------------

export type ScreenIssue = { path: string; message: string };

export function validateScreens(file: ScreenSpecFile, knownActions: readonly string[] | undefined = file.actions): ScreenIssue[] {
  const issues: ScreenIssue[] = [];
  const names = new Set<string>();
  const states = new Set<string>();
  const visit = (p: Prop, path: string) => {
    if (Array.isArray(p)) return p.forEach((x, i) => visit(x, `${path}[${i}]`));
    if (!isObj(p)) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = p as Record<string, any>;
    if ("act" in r && r.act !== "@back" && knownActions && !knownActions.includes(r.act as string))
      issues.push({ path, message: `Unknown action '${String(r.act)}'. Known: ${knownActions.join(", ")}.` });
    if ("msg" in r && !/^[a-zA-Z][\w:.]*$/.test(String(r.msg)))
      issues.push({ path, message: `Message key '${String(r.msg)}' is not a valid i18n key.` });
    if ("pick" in r) for (const [k, v] of Object.entries(r.cases as Record<string, Prop>)) visit(v, `${path}.cases.${k}`);
    if (r.k === "el") {
      if (!/^[A-Z][\w.]*$/.test(String(r.c))) issues.push({ path, message: `Component '${String(r.c)}' must be a PascalCase host component.` });
      for (const [k, v] of Object.entries(r.props as Record<string, Prop>)) visit(v, `${path}.${String(r.c)}.${k}`);
      (r.children as Node[]).forEach((c, i) => visit(c, `${path}.${String(r.c)}[${i}]`));
    }
    if (r.k === "when") {
      visit(r.then as Prop, `${path}.then`);
      if (r.else) visit(r.else as Prop, `${path}.else`);
    }
    if (r.k === "text") visit(r.value as Prop, `${path}.text`);
  };
  file.screens.forEach((s, i) => {
    const path = `screens[${i}](${s.name})`;
    if (!/^[A-Z]\w*$/.test(s.name)) issues.push({ path, message: `Screen name '${s.name}' must be PascalCase.` });
    if (names.has(s.name)) issues.push({ path, message: `Duplicate screen name '${s.name}'.` });
    if (states.has(s.state)) issues.push({ path, message: `Two screens render state '${s.state}'.` });
    names.add(s.name);
    states.add(s.state);
    visit(s.root, path);
  });
  return issues;
}

// ---------------------------------------------------------------------------
// Emission
// ---------------------------------------------------------------------------

const q = (s: string) => JSON.stringify(s);

function propExpr(p: Prop, indent: string): string {
  if (typeof p === "string") return q(p);
  if (typeof p === "number" || typeof p === "boolean") return String(p);
  if (Array.isArray(p)) return `<>\n${p.map((n) => nodeJsx(n, indent + "  ")).join("\n")}\n${indent}</>`;
  if (isNode(p)) return nodeJsx(p, indent, true);
  if ("$" in p) return p.$;
  if ("msg" in p) return `t(${q(p.msg)}, { defaultValue: ${q(p.fallback)} })`;
  if ("act" in p) {
    if (p.act === "@back") return "onBack";
    return p.withValue ? `(value: string) => onAction(${q(p.act)}, value)` : `() => onAction(${q(p.act)})`;
  }
  // pick: a chained conditional over the cases, last case as the fallback.
  const entries = Object.entries(p.cases);
  return entries
    .map(([k, v], i) => (i === entries.length - 1 ? propExpr(v, indent) : `(${p.pick}) === ${q(k)} ? ${propExpr(v, indent)} : `))
    .join("");
}

function attr(name: string, p: Prop, indent: string): string {
  if (name === "...") return `{...${propExpr(p, indent)}}`;
  if (p === true) return name;
  if (typeof p === "string") return `${name}=${q(p)}`;
  return `${name}={${propExpr(p, indent)}}`;
}

function nodeJsx(n: Node, indent: string, inline = false): string {
  const pad = inline ? "" : indent;
  if (n.k === "text") return `${pad}{${propExpr(n.value, indent)}}`;
  if (n.k === "when") {
    const body = `${n.cond} ? ${nodeJsx(n.then, indent + "  ", true)} : ${n.else ? nodeJsx(n.else, indent + "  ", true) : "null"}`;
    return inline ? `(${body})` : `${pad}{${body}}`;
  }
  const attrs = Object.entries(n.props).map(([k, v]) => attr(k, v, indent + "  "));
  const open = attrs.length ? `<${n.c}\n${attrs.map((a) => `${indent}  ${a}`).join("\n")}\n${indent}` : `<${n.c}`;
  if (n.children.length === 0) return `${pad}${open}${attrs.length ? "/>" : " />"}`;
  const kids = n.children.map((c) => nodeJsx(c, indent + "  ")).join("\n");
  return `${pad}${open}>\n${kids}\n${indent}</${n.c}>`;
}

export function generateScreens(file: ScreenSpecFile, source: string): string {
  const propFields = Object.entries(file.props)
    .map(([k, t]) => `  ${k}: ${t}`)
    .join("\n");
  const propNames = Object.keys(file.props).join(", ");
  const screens = file.screens.map((s) => {
    const lets = Object.entries(s.let ?? {})
      .map(([k, v]) => `  const ${k} = ${v}\n`)
      .join("");
    return (
      `/** Renders view state '${s.state}'. Generated from ${source}. */\n` +
      `export function ${s.name}({ model: m, ${propNames} }: ScreenProps<${q(s.state)}>) {\n` +
      `  const { t } = useTranslation(${JSON.stringify(file.namespaces)})\n` +
      lets +
      `  return (\n${nodeJsx(s.root, "    ")}\n  )\n}\n`
    );
  });
  return (
    `// @generated by @components/screens from ${source}. Do not edit; edit the spec and regenerate.\n` +
    `/* eslint-disable */\n` +
    `import { useTranslation } from 'react-i18next'\n` +
    `import type { ${file.model.type} } from ${q(file.model.from)}\n` +
    file.imports.join("\n") +
    `\n\n` +
    `type ScreenProps<S extends ${file.model.type}['state']> = {\n` +
    `  model: Extract<${file.model.type}, { state: S }>\n${propFields}\n}\n\n` +
    screens.join("\n")
  );
}
