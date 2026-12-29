/** Turns a FlowGraph into boxes and arrows with positions. No React here. */
import { Graph, layout } from '@dagrejs/dagre';
import type { FlowGraph, FlowMove } from './types';

export const SEVERAL = '*several';

export interface Box {
  id: string; label: string; detail?: string;
  kind: 'screen' | 'state' | 'several';
  screen: string; state?: string;
  x: number; y: number; width: number; height: number;
}
export interface Arrow { from: string; to: string; labels: string[]; points: { x: number; y: number }[]; x: number; y: number; width: number; height: number }
export interface Diagram { boxes: Box[]; arrows: Arrow[]; width: number; height: number }

export const actionWords = (action: string) => action.toLowerCase().replaceAll('_', ' ');
export const moveWords = (m: FlowMove, withState: boolean) =>
  [m.action ? actionWords(m.action) : 'by itself', withState && m.to.state ? `to ${m.to.state}` : '', m.when ? `(${m.when})` : ''].filter(Boolean).join(' ');

type Node = Omit<Box, 'x' | 'y' | 'width' | 'height'>;
type Edge = { from: string; to: string; label: string };

function place(nodes: Node[], edges: Edge[], rankdir: 'TB' | 'LR'): Diagram {
  const g = new Graph({ multigraph: false });
  g.setGraph({ rankdir, nodesep: 28, ranksep: rankdir === 'LR' ? 28 : 44, edgesep: 20, marginx: 24, marginy: 24 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodes) {
    g.setNode(n.id, { width: Math.max(96, Math.max(n.label.length * 8.5, (n.detail?.length ?? 0) * 6.5) + 28), height: n.detail ? 52 : 40 });
  }
  const merged = new Map<string, Edge & { labels: string[] }>();
  for (const e of edges) {
    const key = `${e.from}\n${e.to}`;
    const known = merged.get(key) ?? { ...e, labels: [] };
    if (!known.labels.includes(e.label)) known.labels.push(e.label);
    merged.set(key, known);
  }
  for (const e of merged.values()) {
    g.setEdge(e.from, e.to, { width: Math.max(...e.labels.map((l) => l.length)) * 6.4 + 12, height: e.labels.length * 16 + 4, labelpos: 'c' });
  }
  layout(g);
  const size = g.graph() as { width?: number; height?: number };
  return {
    boxes: nodes.map((n) => {
      const { x, y, width, height } = g.node(n.id) as Box;
      return { ...n, x, y, width, height };
    }),
    arrows: [...merged.values()].map((e) => {
      const { points, x, y, width, height } = g.edge(e.from, e.to) as Arrow;
      return { from: e.from, to: e.to, labels: e.labels, points, x, y, width, height };
    }),
    width: size.width ?? 0,
    height: size.height ?? 0,
  };
}

/** One box per screen, with only the moves between screens. */
export function screensDiagram(flow: FlowGraph): Diagram {
  return place(
    flow.screens.map((s) => ({ id: s.name, label: s.name, detail: s.states.length === 1 ? '1 state' : `${s.states.length} states`, kind: 'screen', screen: s.name })),
    flow.moves.filter((m) => m.from.screen !== m.to.screen).map((m) => ({ from: m.from.screen, to: m.to.screen, label: moveWords(m, true) })),
    'TB',
  );
}

/**
 * One screen's states, and the screens they lead to. A tap that starts in more
 * than two states is drawn once, from a shared box, to keep it readable.
 */
export function statesDiagram(flow: FlowGraph, screen: string): Diagram {
  const states = flow.screens.find((s) => s.name === screen)?.states ?? [];
  const id = (p: FlowMove['to']) => (p.screen === screen && p.state ? `state:${p.state}` : `screen:${p.screen}`);
  const nodes: Node[] = states.map((state) => ({ id: `state:${state}`, label: state, kind: 'state', screen, state }));
  const edges: Edge[] = [];
  const groups = new Map<string, FlowMove[]>();
  for (const m of flow.moves.filter((move) => move.from.screen === screen)) {
    const key = JSON.stringify([m.action, m.to, m.when]);
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  for (const group of groups.values()) {
    const first = group[0]!;
    const to = id(first.to);
    const label = moveWords(first, first.to.screen !== screen);
    const from = group.length > 2 ? [SEVERAL] : group.map((m) => id(m.from));
    // Staying in the same state is in the written list, not drawn.
    for (const f of from) if (f !== to) edges.push({ from: f, to, label });
    if (group.length > 2 && !nodes.some((n) => n.id === SEVERAL)) nodes.push({ id: SEVERAL, label: 'Several states', detail: 'listed below', kind: 'several', screen });
    if (first.to.screen !== screen && !nodes.some((n) => n.id === to)) nodes.push({ id: to, label: first.to.screen, detail: 'screen', kind: 'screen', screen: first.to.screen });
  }
  return place(nodes, edges, 'LR');
}
