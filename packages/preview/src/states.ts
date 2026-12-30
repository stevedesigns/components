/** Names, kinds and search for the states pages. No React here. */
import type { Scenario } from './types';

export type StateKind = 'normal' | 'waiting' | 'problem';
/** What to call a state, when the name in the design isn't plain enough. */
export interface StateNote { name?: string; kind?: StateKind }
/** { [screen]: { [scenario]: note } } */
export type StateNotes = Record<string, Record<string, StateNote>>;

export const KINDS: { kind: StateKind; label: string; plural: string; color: string }[] = [
  { kind: 'normal', label: 'Normal', plural: 'Normal', color: '#8B92A0' },
  { kind: 'waiting', label: 'Waiting', plural: 'Waiting', color: '#B26A00' },
  { kind: 'problem', label: 'Problem', plural: 'Problems', color: '#C62828' },
];

/** "confirmDelete" and "ConfirmDelete" both read "Confirm delete". */
export function plainWords(name: string): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1).split(' ').map((w) => (/^[A-Z]{2,}$/.test(w) ? w : w.toLowerCase())).join(' ');
}

const PROBLEM = /fail|error|invalid|offline|expired|denied|declined|unavailable|taken/i;
const WAITING = /loading|pending|processing|saving|sending|submitting|creating|adding|updating|deleting|removing|busy/i;

/** A guess from the names. A note's kind wins. */
export function guessKind(s: Pick<Scenario, 'scenario' | 'state'>): StateKind {
  const names = `${s.scenario} ${s.state}`;
  return PROBLEM.test(names) ? 'problem' : WAITING.test(names) ? 'waiting' : 'normal';
}

export interface Shown extends Scenario { name: string; screenName: string; kind: StateKind }

export function describe(scenarios: Scenario[], notes: StateNotes = {}): Shown[] {
  return scenarios.map((s) => {
    const note = notes[s.screen]?.[s.scenario];
    return { ...s, name: note?.name ?? plainWords(s.scenario), screenName: plainWords(s.screen), kind: note?.kind ?? guessKind(s) };
  });
}

export function matches(s: Shown, search: string, kind: StateKind | null): boolean {
  if (kind && s.kind !== kind) return false;
  const text = `${s.screenName} ${s.name} ${s.screen} ${s.scenario}`.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

/** The example to open for a move: on the same screen, the one with the closest data. Elsewhere, the one with the most. */
export function landing(states: Shown[], to: { screen: string; state?: string }, from: Shown): Shown | undefined {
  const score = (s: Shown) => (s.screen === from.screen
    ? Object.keys(s.model).filter((k) => JSON.stringify(s.model[k]) === JSON.stringify(from.model[k])).length
    : JSON.stringify(s.model).length);
  return states
    .filter((s) => s.screen === to.screen && (to.state === undefined || s.state === to.state))
    .reduce<Shown | undefined>((best, s) => (!best || score(s) > score(best) ? s : best), undefined);
}

export function byScreen<T extends Scenario>(scenarios: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const s of scenarios) groups.set(s.screen, [...(groups.get(s.screen) ?? []), s]);
  return [...groups];
}
