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
import type { FlowGraph, Scenario } from './types';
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

function groupScenarios(scenarios: Scenario[]) {
  const byScreen = new Map<string, Scenario[]>();
  for (const s of scenarios) {
    if (!byScreen.has(s.screen)) byScreen.set(s.screen, []);
    byScreen.get(s.screen)!.push(s);
  }
  return byScreen;
}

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
  scenarios,
  renderScreen,
  onBack,
  onNavigate,
  actionFieldMap,
  hasFlow,
}: {
  screen: string;
  scenarioName: string;
  scenarios: Scenario[];
  renderScreen: PreviewAppProps['renderScreen'];
  onBack: () => void;
  onNavigate: (screen: string, scenario: string) => void;
  actionFieldMap?: Record<string, Record<string, string>>;
  hasFlow: boolean;
}) {
  const scenario = scenarios.find((s) => s.screen === screen && s.scenario === scenarioName);
  const screenScenarios = scenarios.filter((s) => s.screen === screen);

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

  return (
    <View style={styles.fill}>
      <View style={styles.scenarioHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to scenario index"
          onPress={onBack}
          style={styles.backBtn}
        >
          <Text style={styles.backText}>← Index</Text>
        </Pressable>
        <View style={styles.scenarioBadge}>
          <Text style={styles.scenarioScreen}>{screen}</Text>
          <Text style={styles.scenarioName}> / {scenarioName}</Text>
          {scenario && <Text style={styles.scenarioState}> [{scenario.state}]</Text>}
        </View>
        {hasFlow && (
          <Pressable accessibilityRole="button" accessibilityLabel={`Show flow for ${screen}`} onPress={() => onNavigate('flow', screen)} style={styles.backBtn}>
            <Text style={styles.backText}>Flow</Text>
          </Pressable>
        )}
      </View>

      {/* Scenario switcher: other scenarios for this screen */}
      {screenScenarios.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.switcherScroll}
          contentContainerStyle={styles.switcherContent}
        >
          {screenScenarios.map((s) => (
            <Pressable
              key={s.scenario}
              accessibilityRole="button"
              accessibilityLabel={`Switch to scenario ${s.scenario}`}
              style={[styles.switcherChip, s.scenario === scenarioName && styles.switcherChipActive]}
              onPress={() => s.scenario !== scenarioName && onNavigate(screen, s.scenario)}
            >
              <Text
                style={[styles.switcherText, s.scenario === scenarioName && styles.switcherTextActive]}
              >
                {s.scenario}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Scenario canvas: flex:1 wrapper with minHeight:0 so panels below always get space */}
      <View style={styles.scenarioCanvas}>
        <View style={styles.scenarioContent}>
          {scenario ? (
            <ScenarioView
              scenario={scenario}
              renderScreen={renderScreen}
              localModel={localModel}
              onModelPatch={handleModelPatch}
              screenFieldMap={actionFieldMap?.[screen] ?? {}}
            />
          ) : (
            <UnknownRouteView
              screen={screen}
              scenarioName={scenarioName}
              scenarios={scenarios}
              onNavigate={onNavigate}
            />
          )}
        </View>
      </View>

      <ActionLogPanel />
      <ModelEditPanel
        model={localModel}
        onPatch={handleModelPatch}
        onReset={() => handleModelPatch({ ...(scenario?.model ?? {}) })}
      />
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
// Index page
// ---------------------------------------------------------------------------

function IndexPage({
  scenarios,
  navigate,
  supportsThemeToggle,
  colorScheme,
  onThemeChange,
  hasFlow,
  gaps,
}: {
  hasFlow: boolean;
  /** Actions with no design for when they fail. */
  gaps: number;
  colorScheme: 'light' | 'dark';
  scenarios: Scenario[];
  navigate: (screen: string, scenario: string) => void;
  onThemeChange?: (theme: 'light' | 'dark') => void;
  supportsThemeToggle?: boolean;
}) {
  const grouped = useMemo(() => groupScenarios(scenarios), [scenarios]);

  const toggleTheme = useCallback(() => {
    const next = colorScheme === 'dark' ? 'light' : 'dark';
    onThemeChange?.(next);
  }, [colorScheme, onThemeChange]);

  return (
    <ScrollView style={styles.indexScroll} contentContainerStyle={styles.indexContent}>
      <View style={styles.indexHeader}>
        <Text style={styles.indexTitle}>Preview</Text>
        <Text style={styles.indexSubtitle}>{scenarios.length} scenarios</Text>
        {hasFlow && (
          <Pressable accessibilityRole="button" accessibilityLabel="Show flow" onPress={() => navigate('flow', 'all')} style={styles.themeBtn}>
            <Text style={styles.themeBtnText}>Flow</Text>
          </Pressable>
        )}
        {supportsThemeToggle && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle theme"
            onPress={toggleTheme}
            style={styles.themeBtn}
          >
            <Text style={styles.themeBtnText}>
              {colorScheme === 'dark' ? '☀️ Light' : '🌙 Dark'}
            </Text>
          </Pressable>
        )}
      </View>

      {gaps > 0 && (
        <Pressable accessibilityRole="button" onPress={() => navigate('flow', 'all')} style={styles.gaps}>
          <Text style={styles.gapsText}>{gaps === 1 ? '1 thing has' : `${gaps} things have`} no design for when {gaps === 1 ? 'it fails' : 'they fail'}. See which ›</Text>
        </Pressable>
      )}

      {Array.from(grouped.entries()).map(([screen, items]) => (
        <View key={screen} style={styles.screenSection}>
          <Text style={styles.screenName}>{screen}</Text>
          {items.map((item) => (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${screen}/${item.scenario}`}
              key={item.scenario}
              style={({ pressed }) => [styles.scenarioRow, pressed && styles.rowPressed]}
              onPress={() => navigate(screen, item.scenario)}
            >
              <View style={styles.rowLeft}>
                <Text style={styles.rowScenario}>{item.scenario}</Text>
                <Text style={styles.rowState}>{item.state}</Text>
              </View>
              <Text style={styles.rowArrow}>›</Text>
            </Pressable>
          ))}
        </View>
      ))}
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
}: PreviewAppProps) {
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
              scenarios={scenarios}
              renderScreen={renderScreen}
              onBack={goBack}
              onNavigate={navigate}
              hasFlow={flow !== undefined}
              {...(actionFieldMap !== undefined && { actionFieldMap })}
            />
          </ScenarioErrorBoundary>
        ) : (
          <IndexPage
            scenarios={scenarios}
            navigate={navigate}
            supportsThemeToggle={supportsThemeToggle}
            colorScheme={colorScheme}
            onThemeChange={changeTheme}
            gaps={flow?.screens.reduce((n, s) => n + (s.noFailure?.length ?? 0), 0) ?? 0}
            hasFlow={flow !== undefined}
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
  indexScroll: { flex: 1, backgroundColor: '#f8f8f8' },
  indexContent: { paddingBottom: 40 },
  indexHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 8,
  },
  indexTitle: { fontSize: 22, fontWeight: '700', color: '#111', flex: 1 },
  indexSubtitle: { fontSize: 13, color: '#888' },
  themeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#e8e8e8',
    borderRadius: 8,
  },
  themeBtnText: { fontSize: 13 },
  gaps: { marginHorizontal: 16, marginTop: 8, padding: 12, borderRadius: 10, backgroundColor: '#FFF4D6' },
  gapsText: { fontSize: 14, color: '#6B4A00' },
  screenSection: {
    marginTop: 16,
    marginHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  screenName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  scenarioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f4',
  },
  rowPressed: { backgroundColor: '#f5f5f5' },
  rowLeft: { flex: 1, gap: 2 },
  rowScenario: { fontSize: 15, fontWeight: '500', color: '#111' },
  rowState: { fontSize: 12, color: '#888', fontFamily: 'monospace' },
  rowArrow: { fontSize: 18, color: '#c0c0c0' },
  scenarioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    backgroundColor: '#fff',
    gap: 10,
  },
  backBtn: { paddingVertical: 4, paddingRight: 8 },
  backText: { fontSize: 14, color: '#007AFF' },
  scenarioBadge: { flexDirection: 'row', flexWrap: 'wrap', flex: 1 },
  scenarioScreen: { fontSize: 13, fontWeight: '700', color: '#333' },
  scenarioName: { fontSize: 13, color: '#555' },
  scenarioState: { fontSize: 12, color: '#888', fontFamily: 'monospace' },
  switcherScroll: { borderBottomWidth: 1, borderBottomColor: '#f0f0f0', flexGrow: 0, flexShrink: 0, maxHeight: 44 },
  switcherContent: { paddingHorizontal: 10, paddingVertical: 6, gap: 6, flexDirection: 'row', alignItems: 'center' },
  switcherChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },
  switcherChipActive: { backgroundColor: '#007AFF' },
  switcherText: { fontSize: 12, color: '#555' },
  switcherTextActive: { color: '#fff', fontWeight: '600' },
  scenarioCanvas: {
    flex: 1,
    minHeight: 0,          // prevents flex:1 from starving sibling panels
    alignItems: 'center',  // center the mobile canvas horizontally
  },
  scenarioContent: { flex: 1, width: '100%', maxWidth: 430 },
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
