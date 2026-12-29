/**
 * React component tests for PreviewApp: navigation, error boundary, build status overlay.
 * Uses jsdom + react-dom; react-native is aliased to __mocks__/react-native.ts.
 */
import React from 'react';
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';

// Import components under test using internal paths (not package entry, avoid circular).
// react-native is aliased to the mock in vitest.config.ts.
import { ScenarioErrorBoundary, BuildStatusOverlay, PreviewApp, type BuildStatus } from './PreviewApp';
import type { Scenario } from './types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let container: HTMLElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  container.remove();
});

function render(element: React.ReactElement) {
  const root = createRoot(container);
  act(() => { root.render(element); });
  return {
    getText: () => container.textContent ?? '',
    query: (selector: string) => container.querySelector(selector),
    queryAll: (selector: string) => Array.from(container.querySelectorAll(selector)),
    click: (selector: string) => {
      const el = container.querySelector(selector) as HTMLElement | null;
      if (!el) throw new Error(`Element not found: ${selector}`);
      act(() => { el.click(); });
    },
    rerender: (el: React.ReactElement) => { act(() => { root.render(el); }); },
    root,
  };
}

// ---------------------------------------------------------------------------
// ScenarioErrorBoundary
// ---------------------------------------------------------------------------

describe('ScenarioErrorBoundary', () => {
  // A child that throws when `shouldThrow` is true
  function Bomb({ shouldThrow, label }: { shouldThrow: boolean; label: string }) {
    if (shouldThrow) throw new Error('test-render-error');
    return React.createElement('div', { 'data-testid': 'content' }, label);
  }

  it('renders children normally when no error', () => {
    const { getText } = render(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a' },
        React.createElement(Bomb, { shouldThrow: false, label: 'hello' }),
      ),
    );
    expect(getText()).toContain('hello');
  });

  it('catches a render error and shows error UI', () => {
    // Suppress React error overlay noise in tests
    const originalError = console.error;
    console.error = () => {};
    const { getText } = render(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a' },
        React.createElement(Bomb, { shouldThrow: true, label: 'boom' }),
      ),
    );
    console.error = originalError;
    expect(getText()).toContain('Render error');
    expect(getText()).toContain('test-render-error');
  });

  it('resets (shows children) when resetKey changes after error', () => {
    const originalError = console.error;
    console.error = () => {};

    const { getText, rerender } = render(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a' },
        React.createElement(Bomb, { shouldThrow: true, label: 'boom' }),
      ),
    );
    expect(getText()).toContain('Render error');

    console.error = originalError;

    // Navigate to a new route: resetKey changes, children now healthy
    rerender(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-b' },
        React.createElement(Bomb, { shouldThrow: false, label: 'recovered' }),
      ),
    );
    expect(getText()).toContain('recovered');
    expect(getText()).not.toContain('Render error');
  });

  it('stays in error state when resetKey stays the same', () => {
    const originalError = console.error;
    console.error = () => {};

    const { getText, rerender } = render(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a' },
        React.createElement(Bomb, { shouldThrow: true, label: 'boom' }),
      ),
    );
    expect(getText()).toContain('Render error');

    // Same route key, source still broken
    rerender(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a' },
        React.createElement(Bomb, { shouldThrow: false, label: 'fixed-but-same-key' }),
      ),
    );
    // Still shows error since key didn't change
    expect(getText()).toContain('Render error');
    console.error = originalError;
  });

  it('resets when route suffix changes (build revision increment)', () => {
    const originalError = console.error;
    console.error = () => {};

    const { getText, rerender } = render(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a:0' },
        React.createElement(Bomb, { shouldThrow: true, label: 'boom' }),
      ),
    );
    expect(getText()).toContain('Render error');

    console.error = originalError;

    // Source repaired, buildRevision increments → resetKey changes even on same route
    rerender(
      React.createElement(ScenarioErrorBoundary, { resetKey: 'route-a:1', children: React.createElement(Bomb, { shouldThrow: false, label: 'fixed-after-rebuild' }) }),
    );
    expect(getText()).toContain('fixed-after-rebuild');
    expect(getText()).not.toContain('Render error');
  });
});

// ---------------------------------------------------------------------------
// BuildStatusOverlay
// ---------------------------------------------------------------------------

describe('BuildStatusOverlay', () => {
  it('renders nothing when state is ok', () => {
    const status: BuildStatus = { state: 'ok', ts: 1 };
    const { query } = render(React.createElement(BuildStatusOverlay, { status }));
    // Should render null, nothing in DOM from the overlay
    expect(query('[data-rn="View"]')).toBeNull();
  });

  it('renders building banner when state is building', () => {
    const status: BuildStatus = { state: 'building', ts: 1 };
    const { getText } = render(React.createElement(BuildStatusOverlay, { status }));
    expect(getText()).toContain('Building...');
  });

  it('renders error summary when state is error', () => {
    const status: BuildStatus = { state: 'error', error: 'Schema error: unknown token\npath: screens.A.actions[0]', ts: 1 };
    const { getText } = render(React.createElement(BuildStatusOverlay, { status }));
    expect(getText()).toContain('Schema error: unknown token');
  });

  it('shows only first non-empty line as summary (not the full error)', () => {
    const error = 'First line of error\nSecond line with detail\nThird line with allowed values';
    const status: BuildStatus = { state: 'error', error, ts: 1 };
    const { getText, query } = render(React.createElement(BuildStatusOverlay, { status }));
    expect(getText()).toContain('First line of error');
    // Detail section not visible yet (collapsed)
    expect(query('button')).not.toBeNull(); // "▼ details" toggle present
    expect(getText()).not.toContain('Second line with detail');
  });

  it('expands to show full error text when details button is clicked', () => {
    const error = 'Build failed\npath: screens.A\nallowed: SUBMIT, CANCEL';
    const status: BuildStatus = { state: 'error', error, ts: 1 };
    const { getText, click } = render(React.createElement(BuildStatusOverlay, { status }));

    // Click the details toggle button
    click('button');
    expect(getText()).toContain('path: screens.A');
    expect(getText()).toContain('allowed: SUBMIT, CANCEL');
  });

  it('collapses detail when details button is clicked again', () => {
    const error = 'Build failed\npath: screens.A\nallowed: SUBMIT, CANCEL';
    const status: BuildStatus = { state: 'error', error, ts: 1 };
    const { getText, click } = render(React.createElement(BuildStatusOverlay, { status }));

    click('button'); // expand
    expect(getText()).toContain('path: screens.A');
    click('button'); // collapse
    expect(getText()).not.toContain('path: screens.A');
  });

  it('shows no details toggle when error is single-line (nothing to expand)', () => {
    const status: BuildStatus = { state: 'error', error: 'Short error.', ts: 1 };
    const { query } = render(React.createElement(BuildStatusOverlay, { status }));
    // summary.length === error.trim().length, so hasDetail = false
    expect(query('button')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// PreviewApp: full navigation flow
// ---------------------------------------------------------------------------

describe('PreviewApp navigation', () => {
  // A minimal renderScreen that renders screen/scenario/state as text
  function renderScreen({ screen, state, model, actions }: {
    screen: string; state: string; model: Record<string, unknown>;
    actions: Record<string, (...args: unknown[]) => void>;
  }) {
    return React.createElement('div', { 'data-testid': 'scenario-content' },
      React.createElement('span', { 'data-testid': 'screen-id' }, screen),
      React.createElement('span', { 'data-testid': 'state-id' }, state),
      React.createElement('span', { 'data-testid': 'amount-value' }, String(model.amount ?? '')),
      React.createElement('button', {
        'data-testid': 'update-btn',
        onClick: () => actions.onUpdateAmount?.('99'),
      }, 'Update amount'),
    );
  }

  const scenarios: Scenario[] = [
    { screen: 'SendAmount', scenario: 'default', state: 'ready', model: { amount: '0' } },
    { screen: 'SendAmount', scenario: 'prefilled', state: 'ready', model: { amount: '50' } },
    { screen: 'ReviewSend', scenario: 'default', state: 'ready', model: {} },
  ];

  const actionFieldMap = {
    SendAmount: { onUpdateAmount: 'amount' },
  };

  it('renders index with all screen groups', () => {
    const { getText } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/',
    }));
    expect(getText()).toContain('SendAmount');
    expect(getText()).toContain('ReviewSend');
  });

  it('renders scenario view when initialPath matches a scenario', () => {
    const { getText } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/SendAmount/default',
    }));
    // Should show the rendered screen content
    expect(getText()).toContain('SendAmount');
    expect(getText()).toContain('ready');
  });

  it('shows initial model values from scenario fixture', () => {
    const { query } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/SendAmount/default',
    }));
    const amountEl = query('[data-testid="amount-value"]') as HTMLElement | null;
    expect(amountEl?.textContent).toBe('0');
  });

  it('Tier 1: action with declared field updates localModel (no snap-back)', () => {
    const { query } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      actionFieldMap,
      initialPath: '/SendAmount/default',
    }));
    const btn = query('[data-testid="update-btn"]') as HTMLElement | null;
    act(() => { btn?.click(); });
    const amountEl = query('[data-testid="amount-value"]') as HTMLElement | null;
    // onUpdateAmount maps to 'amount' via actionFieldMap → localModel.amount = '99'
    expect(amountEl?.textContent).toBe('99');
  });

  it('Tier 1: action without declared field does NOT create spurious model entry', () => {
    // No actionFieldMap passed → no field patching
    function renderWithLog({ actions }: { screen: string; state: string; model: Record<string, unknown>; actions: Record<string, (...args: unknown[]) => void> }) {
      return React.createElement('button', {
        'data-testid': 'fire-btn',
        onClick: () => actions.onUpdateAmount?.('99'),
      }, 'fire');
    }
    const patchedFields: string[] = [];
    function trackingRender(args: { screen: string; state: string; model: Record<string, unknown>; actions: Record<string, (...args: unknown[]) => void> }) {
      patchedFields.length = 0;
      Object.keys(args.model).forEach((k) => patchedFields.push(k));
      return renderWithLog(args);
    }
    const { query } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen: trackingRender,
      // No actionFieldMap
      initialPath: '/SendAmount/default',
    }));
    act(() => { (query('[data-testid="fire-btn"]') as HTMLElement | null)?.click(); });
    // 'amount' was in original model, 'updateAmount' should NOT have been added
    expect(patchedFields).not.toContain('updateAmount');
  });

  it('shows unknown route view for a path with no matching scenario', () => {
    const { getText } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/NoSuchScreen/missing',
    }));
    // Should show something about not finding the scenario (not a blank crash)
    expect(getText().length).toBeGreaterThan(0);
  });

  it('scenario switcher shows all scenarios for the current screen', () => {
    const { getText } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/SendAmount/default',
    }));
    // Both scenarios for SendAmount should appear as chips
    expect(getText()).toContain('default');
    expect(getText()).toContain('prefilled');
  });

  it('switcher chips and scenario content both render (height regression guard)', () => {
    // Regression: without flexGrow:0+maxHeight the switcher ScrollView consumed
    // the full viewport height (414px on mobile), pushing scenario content off
    // screen. jsdom cannot measure layout, so we verify both are present in DOM.
    const { getText } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/SendAmount/default',
    }));
    const text = getText();
    // Switcher chips must be present
    expect(text).toContain('default');
    expect(text).toContain('prefilled');
    // Scenario renderScreen output must ALSO be present in the same render
    expect(text).toContain('SendAmount'); // screen id from renderScreen
    expect(text).toContain('ready');      // state id from renderScreen
  });

  it('ModelEditPanel appears and shows model fields when expanded', () => {
    const { getText, queryAll, click } = render(React.createElement(PreviewApp, {
      scenarios,
      renderScreen,
      initialPath: '/SendAmount/default',
    }));
    // Before expand: "Sample data" header visible
    expect(getText()).toContain('Sample data');
    // Click to expand (the Sample data header button)
    const buttons = queryAll('button') as HTMLElement[];
    const modelBtn = buttons.find((b) => b.textContent?.includes('Sample data'));
    if (modelBtn) act(() => { modelBtn.click(); });
    // After expand: should show field names
    expect(getText()).toContain('amount');
  });
});

describe('Flow page', () => {
  const flow = {
    screens: [{ name: 'A', states: ['ready', 'x', 'y'], unmapped: ['TYPE'], noFailure: ['OPEN_B'] }, { name: 'B', states: ['ready'], unmapped: [] }],
    moves: [
      ...['ready', 'x', 'y'].map((state) => ({ from: { screen: 'A', state }, action: 'OPEN_B', to: { screen: 'B' } })),
      { from: { screen: 'A', state: 'ready' }, action: 'SAVE', to: { screen: 'A', state: 'x' }, when: 'offline' },
      { from: { screen: 'B', state: 'ready' }, action: 'BACK', to: { screen: 'A' } },
    ],
  };
  const flowScenarios: Scenario[] = [{ screen: 'A', scenario: 'offline', state: 'x', model: {} }];
  const app = (path: string) => React.createElement(PreviewApp, { scenarios: flowScenarios, flow, initialPath: path, renderScreen: ({ state }) => React.createElement('div', null, `rendered ${state}`) });

  it('says what has no design for failing, and leads to the list', () => {
    const view = render(app('/'));
    expect(view.getText()).toContain('1 thing has no design for when it fails');
    view.click('[accessibilitylabel="Show flow"]');
    expect(view.getText()).toContain('A: no design for when these fail');
  });

  it('maps the screens, opens one, then opens a state', () => {
    const view = render(app('/flow/all'));
    expect(view.getText()).toContain('open b');
    expect(view.getText()).toContain('A, no move set: type');
    expect(view.getText()).not.toContain('offline');
    view.click('[accessibilitylabel="Show screen A"]');
    expect(view.getText()).toContain('save (offline)');
    expect(view.getText()).toContain('from ready, x, y');
    view.click('[accessibilitylabel="Open state x"]');
    expect(view.getText()).toContain('rendered x');
  });
});
