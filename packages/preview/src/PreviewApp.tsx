/**
 * PreviewApp: kit-agnostic Expo preview shell.
 *
 * Renders every scenario from a generated build's src/scenarios.ts.
 * Pass `scenarios` and a `renderScreen` function that maps
 * { screen, state, model, actions } -> ReactElement.
 *
 * Uses window.history.pushState + popstate for usable browser navigation.
 * Error boundary resets on route change via key prop.
 * Shows a build-status overlay if `.design-status.json` is served beside the app.
 */
import React, {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Appearance,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { ActionLogPanel, ActionLogProvider, useActionLog } from './ActionLog';
import { FlowPage } from './FlowPage';
import { moveWords } from './flowLayout';
import { Dot, INK, QUIET, SideList, StateCard, useWidth, WIDE } from './StateParts';
import { byScreen, describe, KINDS, landing, type Shown, type StateNotes } from './states';
import type { FlowGraph, Scenario } from './types';
import { WallPage, type WallMemory } from './WallPage';
import { parsePath, routeKey, firstErrorLine, actionToField, nextBuildRevision } from './utils';

export interface RenderScreenArgs {
  screen: string;
  state: string;
  model: Record<string, unknown>;
  /** Pass all callbacks here; each fires useActionLog().log(name, value). */
  actions: Record<string, (...args: unknown[]) => void>;
}

export interface PreviewAppProps {
  scenarios: Scenario[];
  renderScreen: (args: RenderScreenArgs) => React.ReactElement | null;
  onThemeChange?: (theme: 'light' | 'dark') => void;
  supportsThemeToggle?: boolean;
  /** Initial URL path for deep-link routing on first render (window.location.pathname on web). */
  initialPath?: string;
  /**
   * Explicit callback→field binding map emitted by the compiler from co-element
   * bind+withValue pairs. Used by Tier 1 auto-patch; never inferred from names.
   * Shape: { [screenName]: { [callbackPropName]: modelFieldName } }
   */
  actionFieldMap?: Record<string, Record<string, string>>;
  /** The generated `flow` export. Adds the Flow page at /flow/all and /flow/{Screen}. */
  flow?: FlowGraph;
  /** Plainer names, and kinds the names don't give away: { NewList: { nameTaken: { name: 'Name already used' } } }. */
  notes?: StateNotes;
}

// parsePath and routeKey imported from ./utils

// ---------------------------------------------------------------------------
// Error boundary that resets when `resetKey` changes (route OR build revision)
// ---------------------------------------------------------------------------

export interface BoundaryState {
  error: string | null;
  errorDetail: string | null;
}

export class ScenarioErrorBoundary extends Component<
  React.PropsWithChildren<{ resetKey: string }>,
  BoundaryState
> {
  override state: BoundaryState = { error: null, errorDetail: null };

  static getDerivedStateFromError(e: unknown): BoundaryState {
    const msg = e instanceof Error ? e.message : String(e);
    const detail = e instanceof Error && e.stack ? e.stack : '';
    return { error: msg, errorDetail: detail };
  }

  override componentDidUpdate(prev: { resetKey: string }) {
    // Reset on route change OR on successful build (buildRevision in key)
    if (prev.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null, errorDetail: null });
    }
  }

  override render() {
    if (this.state.error) {
      return (
        <View style={errStyles.container}>
          <Text style={errStyles.heading}>Render error</Text>
          <Text style={errStyles.message}>{this.state.error}</Text>
          {!!this.state.errorDetail && (
            <ScrollView style={errStyles.stackScroll}>
              <Text style={errStyles.stack}>{this.state.errorDetail}</Text>
            </ScrollView>
          )}
        </View>
      );
    }
    return this.props.children;
  }
}

const errStyles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff8f8',
    justifyContent: 'flex-start',
  },
  heading: { fontSize: 15, fontWeight: '700', color: '#c00', marginBottom: 8 },
  message: { fontSize: 13, color: '#c00', marginBottom: 12 },
  stackScroll: { maxHeight: 320 },
  stack: { fontSize: 11, color: '#888', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
});

// ---------------------------------------------------------------------------
// Build-status overlay (polls .design-status.json at root when on web)
// ---------------------------------------------------------------------------

export interface BuildStatus {
  state: 'building' | 'ok' | 'error';
  error?: string;
  durationMs?: number;
  ts: number;
}

export function useBuildStatus(): BuildStatus | null {
  const [status, setStatus] = useState<BuildStatus | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const res = await fetch('/design-status.json', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as BuildStatus;
          if (!cancelled) setStatus(data);
        } else {
          if (!cancelled) setStatus(null);
        }
      } catch {
        if (!cancelled) setStatus(null);
      }
      if (!cancelled) timer = setTimeout(poll, 2000);
    }

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  return status;
}

/**
 * Overlay that sits at the top of the screen (absolute, non-blocking).
 * Building: thin yellow banner.
 * Error: red banner with expandable scrollable full error details.
 * Content (last-good) remains visible underneath.
 */
export function BuildStatusOverlay({ status }: { status: BuildStatus }) {
  const [expanded, setExpanded] = useState(false);

  if (status.state === 'ok') return null;

  const isError = status.state === 'error';
  const summary = isError
    ? (status.error ? firstErrorLine(status.error) : 'Build failed')
    : 'Building...';
  const hasDetail = isError && !!status.error && status.error.trim().length > summary.length;

  return (
    <View style={[bsStyles.overlay, isError ? bsStyles.error : bsStyles.building]}>
      <View style={bsStyles.row}>
        <Text style={bsStyles.icon}>{isError ? '⚠' : '⟳'}</Text>
        <Text style={bsStyles.summary} numberOfLines={expanded ? undefined : 1}>
          {summary}
        </Text>
        {hasDetail && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? 'Hide error details' : 'Show error details'}
            onPress={() => setExpanded(!expanded)}
            style={bsStyles.toggle}
          >
            <Text style={bsStyles.toggleText}>{expanded ? '▲ hide' : '▼ details'}</Text>
          </Pressable>
        )}
      </View>
      {expanded && isError && !!status.error && (
        <ScrollView style={bsStyles.detail} nestedScrollEnabled>
          <Text style={bsStyles.detailText}>{status.error}</Text>
        </ScrollView>
      )}
    </View>
  );
}

const bsStyles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingTop: 6,
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  building: { backgroundColor: '#ffe58f' },
  error: { backgroundColor: '#fee' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  icon: { fontSize: 13, color: '#c00' },
  summary: { flex: 1, fontSize: 12, fontWeight: '600', color: '#c00' },
  toggle: { paddingHorizontal: 6, paddingVertical: 2 },
  toggleText: { fontSize: 11, color: '#007AFF', fontWeight: '600' },
  detail: { maxHeight: 220, marginTop: 6, backgroundColor: '#fff8f8', borderRadius: 6, padding: 8 },
  detailText: {
    fontSize: 11,
    color: '#555',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 16,
  },
});

// ---------------------------------------------------------------------------
// Model edit panel (Tier 2: direct field editing for booleans and strings)
// ---------------------------------------------------------------------------

function ModelEditPanel({
  model,
  onPatch,
  onReset,
}: {
  model: Record<string, unknown>;
  onPatch: (patch: Record<string, unknown>) => void;
  onReset: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  // Only scalar fields are editable; arrays/objects shown read-only
  const fields = Object.entries(model);
  if (fields.length === 0) return null;

  const isScalar = (v: unknown) =>
    typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';

  return (
    <View style={meStyles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={expanded ? 'Collapse sample data editor' : 'Expand sample data editor'}
        style={meStyles.header}
        onPress={() => setExpanded(!expanded)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Text style={meStyles.headerText}>Sample data</Text>
        <Text style={meStyles.localBadge}>local</Text>
        <Text style={meStyles.toggle}>{expanded ? '\u25b2' : '\u25bc'}</Text>
      </Pressable>
      {expanded && (
        <>
          <ScrollView style={meStyles.fieldsScroll} nestedScrollEnabled>
            {fields.map(([k, v]) => (
              <View key={k} style={meStyles.fieldRow}>
                <Text style={meStyles.fieldKey}>{k}</Text>
                {typeof v === 'boolean' ? (
                  <Pressable
                    accessibilityRole="switch"
                    accessibilityState={{ checked: v }}
                    aria-checked={v}
                    accessibilityLabel={`Toggle ${k}`}
                    style={[meStyles.boolBtn, v && meStyles.boolBtnOn]}
                    onPress={() => onPatch({ [k]: !v })}>
                    <Text style={[meStyles.boolText, v && meStyles.boolTextOn]}>
                      {v ? 'true' : 'false'}
                    </Text>
                  </Pressable>
                ) : typeof v === 'string' || typeof v === 'number' ? (
                  <TextInput
                    style={meStyles.textInput}
                    accessibilityLabel={`Edit ${k}`}
                    value={String(v ?? '')}
                    onChangeText={(text) =>
                      onPatch({ [k]: typeof v === 'number' ? Number(text) || 0 : text })
                    }
                  />
                ) : (
                  // Complex value (array/object): read-only display
                  <Text style={meStyles.readOnly} numberOfLines={1}>
                    {JSON.stringify(v)}
                  </Text>
                )}
              </View>
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset sample data to scenario fixture"
            style={meStyles.resetBtn}
            onPress={onReset}
          >
            <Text style={meStyles.resetText}>Reset to fixture</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const meStyles = StyleSheet.create({
  container: { borderTopWidth: 1, borderTopColor: '#e0e0e0', flexShrink: 0 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fafafa',
    minHeight: 36,
  },
  headerText: { fontSize: 11, fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, flex: 1 },
  localBadge: { fontSize: 10, color: '#aaa', marginRight: 6, fontStyle: 'italic' },
  toggle: { fontSize: 11, color: '#888' },
  fieldsScroll: { maxHeight: 180 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 5, gap: 8, borderBottomWidth: 1, borderBottomColor: '#f4f4f4' },
  fieldKey: { fontSize: 12, color: '#555', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', flex: 1 },
  boolBtn: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, backgroundColor: '#e8e8e8' },
  boolBtnOn: { backgroundColor: '#007AFF' },
  boolText: { fontSize: 11, fontWeight: '600', color: '#555' },
  boolTextOn: { color: '#fff' },
  textInput: { flex: 2, fontSize: 12, color: '#111', borderWidth: 1, borderColor: '#ddd', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  readOnly: { flex: 2, fontSize: 11, color: '#aaa', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontStyle: 'italic' },
  resetBtn: { paddingHorizontal: 12, paddingVertical: 6, alignItems: 'flex-end', backgroundColor: '#fafafa', borderTopWidth: 1, borderTopColor: '#f0f0f0' },
  resetText: { fontSize: 11, color: '#007AFF' },
});

// ---------------------------------------------------------------------------
// Scenario view (stateful local model, Tier 1 action patching)
// ---------------------------------------------------------------------------

function ScenarioView({
  scenario,
  renderScreen,
  localModel,
  onModelPatch,
  screenFieldMap,
}: {
  scenario: Scenario;
  renderScreen: PreviewAppProps['renderScreen'];
  localModel: Record<string, unknown>;
  onModelPatch: (patch: Record<string, unknown>) => void;
  /** Explicit callback→field map for this screen. Only declared pairs trigger patching. */
  screenFieldMap: Record<string, string>;
}) {
  const { log } = useActionLog();

  // Stable proxy: logs, and patches only declared fields (Tier 1)
  const actionsRef = useRef<Record<string, (...args: unknown[]) => void> | null>(null);
  const logRef = useRef(log);
  logRef.current = log;
  const patchRef = useRef(onModelPatch);
  patchRef.current = onModelPatch;
  const fieldMapRef = useRef(screenFieldMap);
  fieldMapRef.current = screenFieldMap;

  if (!actionsRef.current) {
    actionsRef.current = new Proxy({} as Record<string, (...args: unknown[]) => void>, {
      get(_target, prop: string) {
        return (...args: unknown[]) => {
          const value = args.length > 0 ? args[0] : undefined;
          logRef.current(prop, value);
          // Tier 1: only patch if prop is in the explicitly declared field map
          const field = fieldMapRef.current[prop];
          if (value !== undefined && field !== undefined) {
            patchRef.current({ [field]: value });
          }
        };
      },
    });
  }

  const element = renderScreen({
    screen: scenario.screen,
    state: scenario.state,
    model: localModel,
    actions: actionsRef.current,
  });

  if (!element) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>Screen "{scenario.screen}" not found in build.</Text>
      </View>
    );
  }

  return <>{element}</>;
}

// ---------------------------------------------------------------------------
// Scenario page
// ---------------------------------------------------------------------------

function ScenarioPage({
  screen,
  scenarioName,
  states,
  renderScreen,
  onBack,
  onNavigate,
  actionFieldMap,
  flow,
  buildRevision,
}: {
  buildRevision: number;
  screen: string;
  scenarioName: string;
  states: Shown[];
  renderScreen: PreviewAppProps['renderScreen'];
  onBack: () => void;
  onNavigate: (screen: string, scenario: string) => void;
  actionFieldMap?: Record<string, Record<string, string>>;
  flow?: FlowGraph;
}) {
  const scenario = states.find((s) => s.screen === screen && s.scenario === scenarioName);
  const siblings = states.filter((s) => s.screen === screen);
  const [pageWidth, onPage] = useWidth();
  const wide = pageWidth >= WIDE;

  // Local model state: starts from scenario fixture, patched by Tier 1 actions and Tier 2 panel
  const [localModel, setLocalModel] = useState<Record<string, unknown>>(
    () => ({ ...(scenario?.model ?? {}) }),
  );
  // Reset when scenario changes (key-based remount not used here; effect is fine)
  const prevScenarioKey = useRef(`${screen}/${scenarioName}`);
  const scenarioKey = `${screen}/${scenarioName}`;
  if (prevScenarioKey.current !== scenarioKey) {
    prevScenarioKey.current = scenarioKey;
    // Synchronous reset during render is safe for derived state
    setLocalModel({ ...(scenario?.model ?? {}) });
  }

  const handleModelPatch = useCallback((patch: Record<string, unknown>) => {
    setLocalModel((prev) => ({ ...prev, ...patch }));
  }, []);

  const step = (by: number) => {
    const at = siblings.findIndex((s) => s.scenario === scenarioName);
    const next = siblings[(at + by + siblings.length) % siblings.length];
    if (at >= 0 && next && siblings.length > 1) onNavigate(screen, next.scenario);
  };

  // Arrow keys step through the states and Escape goes back, unless someone is typing.
  const keys = useRef({ step, onBack });
  keys.current = { step, onBack };
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const press = (e: KeyboardEvent) => {
      const on = e.target as HTMLElement | null;
      if (on?.matches?.('input, textarea, select, [contenteditable="true"]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowRight') keys.current.step(1);
      else if (e.key === 'ArrowLeft') keys.current.step(-1);
      else if (e.key === 'Escape') keys.current.onBack();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Back to all screens" onPress={onBack} style={styles.back}>
      <Text style={styles.backText}>‹  All screens</Text>
    </Pressable>
  );
  // Its own boundary, so a broken screen still leaves a way to the others.
  const canvas = scenario ? (
    <ScenarioErrorBoundary resetKey={`${scenarioKey}:${buildRevision}`}>
      <ScenarioView
        scenario={scenario}
        renderScreen={renderScreen}
        localModel={localModel}
        onModelPatch={handleModelPatch}
        screenFieldMap={actionFieldMap?.[screen] ?? {}}
      />
    </ScenarioErrorBoundary>
  ) : (
    <UnknownRouteView screen={screen} scenarioName={scenarioName} scenarios={states} onNavigate={onNavigate} />
  );
  const panels = (
    <>
      <ActionLogPanel />
      <ModelEditPanel
        model={localModel}
        onPatch={handleModelPatch}
        onReset={() => handleModelPatch({ ...(scenario?.model ?? {}) })}
      />
    </>
  );

  if (!wide) {
    return (
      <View onLayout={onPage} style={styles.narrow}>
        <View style={styles.narrowHeader}>
          {back}
          {flow && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Show flow for ${screen}`} onPress={() => onNavigate('flow', screen)} style={styles.back}>
              <Text style={styles.backText}>Flow</Text>
            </Pressable>
          )}
        </View>
        {siblings.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.switcherScroll} contentContainerStyle={styles.switcherContent}>
            {siblings.map((s) => (
              <Pressable
                key={s.scenario}
                accessibilityRole="button"
                accessibilityLabel={`Switch to scenario ${s.scenario}`}
                style={[styles.switcherChip, s.scenario === scenarioName && styles.switcherChipActive]}
                onPress={() => s.scenario !== scenarioName && onNavigate(screen, s.scenario)}
              >
                <Dot kind={s.kind} />
                <Text style={[styles.switcherText, s.scenario === scenarioName && styles.switcherTextActive]}>{s.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {/* flex:1 with minHeight:0 so the panels below always get space */}
        <View style={styles.narrowCanvas}><View style={styles.narrowContent}>{canvas}</View></View>
        {panels}
      </View>
    );
  }

  const moves = scenario && flow ? flow.moves.filter((m) => m.from.screen === screen && m.from.state === scenario.state) : [];

  return (
    <View onLayout={onPage} style={styles.page}>
      <SideList
        groups={byScreen(states)}
        screen={screen}
        scenario={scenarioName}
        onAll={onBack}
        onScreen={(name) => { const first = states.find((s) => s.screen === name); if (first) onNavigate(name, first.scenario); }}
        onOpen={onNavigate}
      />
      <ScrollView style={styles.fill} contentContainerStyle={styles.wideContent}>
        {back}
        <View style={styles.columns}>
          <View style={styles.phone}>{canvas}</View>
          {scenario && (
            <View style={styles.about}>
              <Text accessibilityRole="header" style={styles.name}>{scenario.name}</Text>
              <Text style={styles.screenName}>{scenario.screenName}</Text>
              <View style={styles.buttons}>
                <Pressable accessibilityRole="button" onPress={() => step(-1)} style={styles.button}><Text style={styles.buttonText}>Previous</Text></Pressable>
                <Pressable accessibilityRole="button" onPress={() => step(1)} style={styles.button}><Text style={styles.buttonText}>Next</Text></Pressable>
                {flow && <Pressable accessibilityRole="button" accessibilityLabel={`Show flow for ${screen}`} onPress={() => onNavigate('flow', screen)} style={styles.button}><Text style={styles.buttonText}>Flow</Text></Pressable>}
              </View>
              <Text style={styles.term}>Kind</Text>
              <View style={styles.kind}><Dot kind={scenario.kind} /><Text style={styles.value}>{KINDS.find((k) => k.kind === scenario.kind)!.label}</Text></View>
              <Text style={styles.term}>Name in the code</Text>
              <Text selectable style={styles.value}>{screen} / {scenarioName}{scenario.state === scenarioName ? '' : ` [${scenario.state}]`}</Text>
              {moves.length > 0 && <Text style={styles.term}>From here</Text>}
              {moves.map((m, i) => {
                const to = landing(states, m.to, scenario);
                const words = moveWords(m, false);
                return (
                  <Pressable key={i} accessibilityRole="link" disabled={!to} onPress={() => to && onNavigate(to.screen, to.scenario)} style={styles.move}>
                    <Text style={styles.moveText}>{words.charAt(0).toUpperCase() + words.slice(1)}: <Text style={styles.moveTo}>{to ? (m.to.screen === screen ? to.name : m.to.state ? `${to.screenName}, ${to.name}` : to.screenName) : m.to.screen}</Text></Text>
                  </Pressable>
                );
              })}
              <View style={styles.siblings}>
                {siblings.map((s) => <StateCard key={s.scenario} small item={s} width={88} selected={s.scenario === scenarioName} renderScreen={renderScreen} onPress={() => onNavigate(screen, s.scenario)} />)}
              </View>
              <View style={styles.panels}>{panels}</View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Unknown route view
// ---------------------------------------------------------------------------

function UnknownRouteView({
  screen,
  scenarioName,
  scenarios,
  onNavigate,
}: {
  screen: string;
  scenarioName: string;
  scenarios: Scenario[];
  onNavigate: (screen: string, scenario: string) => void;
}) {
  const matchingScreen = scenarios.filter((s) => s.screen === screen);
  const allScreens = [...new Set(scenarios.map((s) => s.screen))];

  return (
    <ScrollView style={styles.unknownScroll} contentContainerStyle={styles.unknownContent}>
      <Text style={styles.unknownHeading}>Not found</Text>
      <Text style={styles.unknownDesc}>
        /{screen}/{scenarioName}
      </Text>

      {matchingScreen.length > 0 ? (
        <>
          <Text style={styles.unknownHint}>Scenarios on "{screen}":</Text>
          {matchingScreen.map((s) => (
            <Pressable
              key={s.scenario}
              accessibilityRole="link"
              onPress={() => onNavigate(s.screen, s.scenario)}
              style={styles.unknownLink}
            >
              <Text style={styles.unknownLinkText}>/{s.screen}/{s.scenario}</Text>
            </Pressable>
          ))}
        </>
      ) : (
        <>
          <Text style={styles.unknownHint}>Available screens:</Text>
          {allScreens.map((sc) => (
            <Pressable
              key={sc}
              accessibilityRole="link"
              onPress={() => {
                const first = scenarios.find((s) => s.screen === sc);
                if (first) onNavigate(first.screen, first.scenario);
              }}
              style={styles.unknownLink}
            >
              <Text style={styles.unknownLinkText}>{sc}</Text>
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// PreviewApp root
// ---------------------------------------------------------------------------

export function PreviewApp({
  scenarios,
  renderScreen,
  supportsThemeToggle = false,
  onThemeChange,
  initialPath,
  actionFieldMap,
  flow,
  notes,
}: PreviewAppProps) {
  const states = useMemo(() => describe(scenarios, notes), [scenarios, notes]);
  const wall = useRef<WallMemory>({ search: '', kind: null, y: 0 });
  const systemScheme = useColorScheme();
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>(systemScheme ?? 'light');
  const changeTheme = useCallback(
    (next: 'light' | 'dark') => {
      setColorScheme(next);
      Appearance.setColorScheme?.(next);
      onThemeChange?.(next);
    },
    [onThemeChange],
  );

  const [route, setRoute] = useState<{ screen: string; scenario: string } | null>(() => {
    if (initialPath) return parsePath(initialPath);
    return null;
  });

  // Usable browser history: pushState on navigate, listen to popstate
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handler = (e: PopStateEvent) => {
      const path: string = (e.state as { path?: string } | null)?.path ?? window.location.pathname;
      setRoute(parsePath(path));
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  const navigate = useCallback((screen: string, scenario: string) => {
    const path = `/${screen}/${scenario}`;
    setRoute({ screen, scenario });
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history) {
      window.history.pushState({ path }, '', path);
    }
  }, []);

  const goBack = useCallback(() => {
    setRoute(null);
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.history) {
      window.history.pushState({ path: '/' }, '', '/');
    }
  }, []);

  const buildStatus = useBuildStatus();

  // Increment buildRevision each time a build transitions to 'ok'.
  // This makes the error boundary recover on same route after source repair.
  const prevStatusRef = useRef<BuildStatus | null>(null);
  const [buildRevision, setBuildRevision] = useState(0);
  const prevState = prevStatusRef.current?.state ?? null;
  const nextState = buildStatus?.state;
  if (nextState && nextBuildRevision(prevState, nextState, buildRevision) !== buildRevision) {
    setBuildRevision((r) => r + 1);
  }
  prevStatusRef.current = buildStatus;

  return (
    <ActionLogProvider>
      <SafeAreaView style={styles.fill}>
        {route?.screen === 'flow' && flow ? (
          <ScenarioErrorBoundary resetKey={`${routeKey(route)}:${buildRevision}`}>
            <FlowPage
              flow={flow}
              screen={flow.screens.some((s) => s.name === route.scenario) ? route.scenario : null}
              scenarios={scenarios}
              onOpen={navigate}
              onBack={goBack}
            />
          </ScenarioErrorBoundary>
        ) : route ? (
          <ScenarioErrorBoundary resetKey={`${routeKey(route)}:${buildRevision}`}>
            <ScenarioPage
              screen={route.screen}
              scenarioName={route.scenario}
              states={states}
              buildRevision={buildRevision}
              renderScreen={renderScreen}
              onBack={goBack}
              onNavigate={navigate}
              {...(flow !== undefined && { flow })}
              {...(actionFieldMap !== undefined && { actionFieldMap })}
            />
          </ScenarioErrorBoundary>
        ) : (
          <WallPage
            key={buildRevision}
            states={states}
            memory={wall.current}
            renderScreen={renderScreen}
            onOpen={navigate}
            gaps={flow?.screens.reduce((n, s) => n + (s.noFailure?.length ?? 0), 0) ?? 0}
            {...(flow !== undefined && { onFlow: () => navigate('flow', 'all') })}
            {...(supportsThemeToggle && { theme: { dark: colorScheme === 'dark', onToggle: () => changeTheme(colorScheme === 'dark' ? 'light' : 'dark') } })}
          />
        )}
        {buildStatus && <BuildStatusOverlay status={buildStatus} />}
      </SafeAreaView>
    </ActionLogProvider>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, flexDirection: 'row', backgroundColor: '#ECEEF2' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { fontSize: 15, fontWeight: '600', color: INK },
  narrow: { flex: 1, backgroundColor: '#fff' },
  narrowHeader: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  narrowCanvas: { flex: 1, minHeight: 0, alignItems: 'center' },
  narrowContent: { flex: 1, width: '100%', maxWidth: 430 },
  switcherScroll: { borderBottomWidth: 1, borderBottomColor: '#DFE2E8', flexGrow: 0, flexShrink: 0, maxHeight: 53 },
  switcherContent: { paddingHorizontal: 16, paddingBottom: 8, gap: 6, flexDirection: 'row', alignItems: 'center' },
  switcherChip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 44, paddingHorizontal: 13, borderRadius: 9, backgroundColor: '#ECEEF2' },
  switcherChipActive: { backgroundColor: INK },
  switcherText: { fontSize: 14, fontWeight: '500', color: INK },
  switcherTextActive: { color: '#fff' },
  wideContent: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 64 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: 28 },
  phone: { width: 390, height: 720, flexShrink: 0, overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: '#DFE2E8', backgroundColor: '#fff' },
  about: { flex: 1, minWidth: 0 },
  name: { fontSize: 26, fontWeight: '600', color: INK },
  screenName: { marginTop: 2, fontSize: 15, color: QUIET },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  button: { height: 44, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1, borderColor: '#C6CAD3', borderRadius: 9, backgroundColor: '#fff' },
  buttonText: { fontSize: 15, fontWeight: '600', color: INK },
  term: { marginTop: 16, marginBottom: 2, fontSize: 13, color: QUIET },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { fontSize: 15, color: INK },
  move: { minHeight: 28, justifyContent: 'center' },
  moveText: { fontSize: 15, color: INK },
  moveTo: { textDecorationLine: 'underline' },
  siblings: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 24 },
  panels: { marginTop: 24, overflow: 'hidden', borderWidth: 1, borderColor: '#DFE2E8', borderRadius: 10, backgroundColor: '#fff' },
  error: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  errorText: { color: '#c00', fontSize: 14, textAlign: 'center' },
  unknownScroll: { flex: 1, backgroundColor: '#fff' },
  unknownContent: { padding: 24 },
  unknownHeading: { fontSize: 18, fontWeight: '700', color: '#c00', marginBottom: 6 },
  unknownDesc: { fontSize: 13, color: '#888', fontFamily: 'monospace', marginBottom: 16 },
  unknownHint: { fontSize: 13, fontWeight: '600', color: '#333', marginBottom: 8 },
  unknownLink: { paddingVertical: 8 },
  unknownLinkText: { fontSize: 14, color: '#007AFF' },
});
