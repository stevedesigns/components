import { describe as group, expect, it } from 'vitest';
import { byScreen, describe, guessKind, landing, matches, plainWords } from './states';

const s = (screen: string, scenario: string, state = 'ready') => ({ screen, scenario, state, model: {} });

group('plainWords', () => {
  it('reads code names as words', () => {
    expect(plainWords('confirmDelete')).toBe('Confirm delete');
    expect(plainWords('NewList')).toBe('New list');
    expect(plainWords('open_url-now')).toBe('Open url now');
    expect(plainWords('KYCReview')).toBe('KYC review');
  });
});

group('kinds', () => {
  it('guesses from the scenario and its state', () => {
    expect(guessKind(s('A', 'offline', 'errorNetwork'))).toBe('problem');
    expect(guessKind(s('A', 'saving'))).toBe('waiting');
    expect(guessKind(s('A', 'typing'))).toBe('normal');
  });
  it('lets a note win', () => {
    const [shown] = describe([s('A', 'nameEmpty')], { A: { nameEmpty: { name: 'No name', kind: 'problem' } } });
    expect(shown).toMatchObject({ name: 'No name', kind: 'problem', screenName: 'A' });
  });
});

group('search', () => {
  const all = describe([s('NewList', 'nameTaken'), s('EditItem', 'saving')]);
  it('finds plain words and code names, in any order', () => {
    expect(all.filter((x) => matches(x, 'taken new', null)).map((x) => x.scenario)).toEqual(['nameTaken']);
    expect(all.filter((x) => matches(x, 'EditItem', null))).toHaveLength(1);
    expect(all.filter((x) => matches(x, '', 'waiting')).map((x) => x.scenario)).toEqual(['saving']);
  });
  it('groups by screen in the design\u2019s order', () => {
    expect(byScreen(all).map(([name]) => name)).toEqual(['NewList', 'EditItem']);
  });
});

group('landing', () => {
  const all = describe([
    { screen: 'One', scenario: 'empty', state: 'ready', model: { items: [], name: 'G' } },
    { screen: 'One', scenario: 'items', state: 'ready', model: { items: ['Milk'], name: 'G' } },
    { screen: 'One', scenario: 'confirm', state: 'confirm', model: { items: ['Milk'], name: 'G' } },
    { screen: 'All', scenario: 'none', state: 'ready', model: { lists: [] } },
    { screen: 'All', scenario: 'some', state: 'ready', model: { lists: ['G'] } },
  ]);
  it('keeps the same data on a screen, and shows a full one elsewhere', () => {
    expect(landing(all, { screen: 'One', state: 'ready' }, all[2]!)?.scenario).toBe('items');
    expect(landing(all, { screen: 'All' }, all[2]!)?.scenario).toBe('some');
    expect(landing(all, { screen: 'All', state: 'gone' }, all[2]!)).toBeUndefined();
  });
});
