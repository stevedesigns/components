/** Where each tap leads, worked out from the design. Feeds the preview's Flow page and `ds flow`. */
import type { DesignSystem, KitScreenSpec } from "@components/schema";

export type FlowMove = {
  from: { screen: string; state: string };
  /** The tap, or null for a move that happens by itself. */
  action: string | null;
  /** No state means the screen as a whole. */
  to: { screen: string; state?: string };
  when?: string;
};
export type FlowGraph = {
  screens: { name: string; states: string[]; /** Taps with no move set. */ unmapped: string[]; /** Actions and states with no design for when they fail. */ noFailure: string[] }[];
  moves: FlowMove[];
};

type Target = NonNullable<KitScreenSpec["on"]>[string];

/** Every action an element tree can fire. */
function actionsIn(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const v of value) actionsIn(v, out);
  else if (value !== null && typeof value === "object") {
    const node = value as Record<string, unknown>;
    if (typeof node.action === "string") out.add(node.action);
    for (const v of Object.values(node)) actionsIn(v, out);
  }
  return out;
}

function targets(target: Target): { to: FlowMove["to"]; when?: string }[] {
  return (Array.isArray(target) ? target : [target]).map((t) => {
    const { to, when } = typeof t === "string" ? { to: t, when: undefined } : t;
    const dot = to.indexOf(".");
    const place = dot < 0 ? { screen: to } : { screen: to.slice(0, dot), state: to.slice(dot + 1) };
    return when === undefined ? { to: place } : { to: place, when };
  });
}

/** Actions that only pass on typed text: a value callback beside the field it fills. */
function typingIn(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const v of value) typingIn(v, out);
  else if (value !== null && typeof value === "object" && !("each" in value)) {
    const props = Object.values(value) as { bind?: string; action?: string; withValue?: boolean }[];
    if (props.some((p) => p?.bind)) for (const p of props) if (p?.action && p.withValue) out.add(p.action);
    for (const v of props) typingIn(v, out);
  }
  return out;
}

const typing = (spec: KitScreenSpec) => Object.values(spec.states).flatMap(({ root }) => [...typingIn(root)]);

/**
 * Everything that has one outcome at most, so nothing shows what happens when
 * it fails. The tool cannot know what reaches a server, so it asks about all of
 * them and `cantFail` is the answer for the rest.
 */
function withoutFailure(spec: KitScreenSpec, screens: NonNullable<DesignSystem["screens"]>): string[] {
  const settled = new Set([...(spec.cantFail ?? []), ...typing(spec)]);
  const branches = (t: Target | undefined) => Array.isArray(t) && t.length > 1;
  // Moving into a state such as loading is covered when that state has a failure.
  const covered = (t: Target | undefined) => t !== undefined && targets(t).every(({ to }) => to.state !== undefined && branches(screens[to.screen]?.after?.[to.state]));
  return [
    ...Object.keys(spec.actions).filter((a) => !branches(spec.on?.[a]) && !covered(spec.on?.[a])),
    ...Object.keys(spec.after ?? {}).filter((s) => !branches(spec.after![s]) && !covered(spec.after![s])),
  ].filter((name) => !settled.has(name));
}

/** What to tell the designer about missing failure designs, or null when there is nothing to say. */
export function failureWarning(design: DesignSystem): string | null {
  const { screens, moves } = flowGraph(design.screens ?? {});
  if (screens.length === 0) return null;
  if (moves.length === 0) return "Warning: no moves yet, so missing failure designs can't be found. Run 'pnpm ds doctor' for what to add.";
  const gaps = screens.filter((s) => s.noFailure.length > 0);
  if (gaps.length === 0) return null;
  return [
    "Warning: nothing is designed for when these fail:",
    ...gaps.map((s) => `  ${s.name}: ${s.noFailure.join(", ")}`),
    "Run 'pnpm ds doctor' for how to fix each one.",
  ].join("\n");
}

export type DesignProblem = { path: string; problem: string; fix: string };

const camel = (name: string) => name.toLowerCase().replace(/_(\w)/g, (_, c: string) => c.toUpperCase());

/** Every missing failure design and unreachable state in a valid design, each with its own fix. For `ds doctor`. */
export function designProblems(design: DesignSystem): DesignProblem[] {
  const screens = design.screens ?? {};
  const graph = flowGraph(screens);
  if (graph.moves.length === 0) {
    return Object.entries(screens).flatMap(([name, spec]) => {
      const typed = typing(spec);
      const actions = Object.keys(spec.actions).filter((a) => !typed.includes(a));
      return actions.length === 0 ? [] : [{
        path: `screens.${name}.on`,
        problem: "No moves, so missing failure states can't be found yet.",
        fix: `Say where each of these leads, and where it leads when it fails: ${actions.join(", ")}. Put states that move on by themselves, such as loading, in 'after'. Where no failure is designed, leave it out. Then run doctor again: it can only find missing failure states once the moves are in.`,
      }];
    });
  }
  const reached = new Set(graph.moves.filter((m) => m.from.screen !== m.to.screen || m.from.state !== m.to.state).map((m) => `${m.to.screen}.${m.to.state}`));
  // A screen opens in its first state, so that one needs no move.
  const unreached = graph.screens.flatMap(({ name, states }) => states.slice(1).filter((s) => !reached.has(`${name}.${s}`)).map((state) => ({
    path: `screens.${name}.states.${state}`,
    problem: "Nothing leads to this state, so nobody would ever see it.",
    fix: `Add ${JSON.stringify(`${name}.${state}`)} as an outcome of the action or 'after' state that causes it, with a 'when'. An action can have more than two outcomes. If nothing causes it, remove the state and its scenarios.`,
  })));
  return [...unreached, ...graph.screens.flatMap(({ name, noFailure }) => noFailure.map((key) => {
    const spec = screens[name]!;
    const group = Object.hasOwn(spec.actions, key) ? "on" : "after";
    const move = spec[group]?.[key];
    const to = move === undefined ? undefined : targets(move)[0]!.to;
    const now = to && [to.screen, to.state].filter(Boolean).join(".");
    const failed = `${name}.${camel(key)}Failed`;
    return {
      path: `screens.${name}.${group}.${key}`,
      problem: now ? `Only leads to ${now}. Nothing is designed for when it fails.` : "No move set, and nothing is designed for when it fails.",
      fix: `Add a state for the failure and a second outcome: ${key}: [${JSON.stringify(now ?? `${name}.${Object.keys(spec.states)[0]}`)}, { to: ${JSON.stringify(failed)}, when: "it fails" }]. A retry button there must fire the action that failed. Only if it never loads, saves, removes or sends anything, add ${JSON.stringify(key)} to screens.${name}.cantFail instead.`,
    };
  }))];
}

export function flowGraph(screens: NonNullable<DesignSystem["screens"]>): FlowGraph {
  const moves: FlowMove[] = [];
  for (const [screen, spec] of Object.entries(screens)) {
    for (const [state, { root }] of Object.entries(spec.states)) {
      const from = { screen, state };
      for (const t of spec.after?.[state] ? targets(spec.after[state]) : []) moves.push({ from, action: null, ...t });
      for (const action of actionsIn(root)) {
        for (const t of spec.on?.[action] ? targets(spec.on[action]) : []) moves.push({ from, action, ...t });
      }
    }
  }
  return {
    screens: Object.entries(screens).map(([name, spec]) => ({
      name,
      states: Object.keys(spec.states),
      unmapped: Object.keys(spec.actions).filter((a) => !spec.on?.[a]),
      noFailure: moves.length > 0 ? withoutFailure(spec, screens) : [],
    })),
    moves,
  };
}

const words = (name: string) => name.toLowerCase().replaceAll("_", " ");
const label = (text: string) => text.replace(/[":;#\n]/g, " ").trim();

/** Mermaid text: one diagram for the kit screens, one per wireframe flow. */
export function flowMermaid(design: DesignSystem): { title: string; mermaid: string }[] {
  const out: { title: string; mermaid: string }[] = [];
  const graph = flowGraph(design.screens ?? {});
  if (graph.moves.length > 0) {
    const id = (p: FlowMove["to"]) => (p.state ? `${p.screen}__${p.state.replace(/\W/g, "_")}` : p.screen);
    const lines = ["stateDiagram-v2", `  [*] --> ${graph.screens[0]!.name}`];
    for (const s of graph.screens) {
      lines.push(`  state ${s.name} {`, ...s.states.map((state) => `    ${id({ screen: s.name, state })}: ${label(state)}`), "  }");
    }
    for (const m of graph.moves) {
      const text = [m.action ? words(m.action) : "", m.when ? `(${label(m.when)})` : ""].filter(Boolean).join(" ");
      lines.push(`  ${id(m.from)} --> ${id(m.to)}${text ? `: ${text}` : ""}`);
    }
    out.push({ title: `${design.metadata.name} screens`, mermaid: lines.join("\n") });
  }
  for (const flow of design.flows) {
    const lines = ["stateDiagram-v2", `  [*] --> ${flow.initial}`];
    for (const [name, screen] of Object.entries(flow.screens)) {
      for (const [event, to] of Object.entries(screen.on)) lines.push(`  ${name} --> ${to}: ${words(event)}`);
      if (screen.after) lines.push(`  ${name} --> ${screen.after.target}: after ${screen.after.delayMs / 1000}s`);
      if (screen.task) {
        lines.push(`  ${name} --> ${screen.task.onDone}: done`);
        for (const [code, to] of Object.entries(screen.task.onError)) {
          lines.push(`  ${name} --> ${to}: failed${code === "default" ? "" : ` (${label(code)})`}`);
        }
      }
    }
    out.push({ title: `${flow.name} flow`, mermaid: lines.join("\n") });
  }
  return out;
}
