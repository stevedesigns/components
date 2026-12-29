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
  screens: { name: string; states: string[]; /** Taps with no move set. */ unmapped: string[] }[];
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
