/** Shared parts of the states pages: the side list, live thumbnails and kind dots. */
import React, { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { RenderScreenArgs } from './PreviewApp';
import { KINDS, type Shown } from './states';

export const INK = '#17181C';
export const QUIET = '#5D636F';
/** From here up there is room for the side list. */
export const WIDE = 900;
const PHONE = { width: 390, height: 640 };

/** The width a view really got. The window's width until it is measured. */
export function useWidth(): [number, (e: { nativeEvent: { layout: { width: number } } }) => void] {
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = useState<number | null>(null);
  return [measured ?? width, (e) => setMeasured(e.nativeEvent.layout.width)];
}

export function Dot({ kind }: { kind: Shown['kind'] }) {
  return <View style={[styles.dot, { backgroundColor: KINDS.find((k) => k.kind === kind)!.color }]} />;
}

/** One broken screen must not take down the whole page. */
class ThumbBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    return this.state.failed ? <View style={styles.broken}><Text style={styles.brokenText}>Render error</Text></View> : this.props.children;
  }
}

const noActions = new Proxy({} as RenderScreenArgs['actions'], { get: () => () => {} });

/** Its own component, so an error while drawing lands in the boundary above it. */
function Drawn({ item, renderScreen }: { item: Shown; renderScreen: (args: RenderScreenArgs) => React.ReactElement | null }) {
  return renderScreen({ screen: item.screen, state: item.state, model: item.model, actions: noActions });
}

/** The real screen, drawn small. It can't be tapped, focused or read out. */
export function Thumb({ item, width, renderScreen, selected = false }: {
  item: Shown;
  width: number;
  renderScreen: (args: RenderScreenArgs) => React.ReactElement | null;
  selected?: boolean;
}) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  // On the web, only draw screens near the window, so hundreds of states stay quick.
  const [near, setNear] = useState(Platform.OS !== 'web' || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = box.current as unknown as HTMLElement | null;
    node?.setAttribute?.('inert', '');
    if (near || !node) return;
    const observer = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) setNear(true); }, { rootMargin: '600px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [near]);

  const scale = width / PHONE.width;
  const height = PHONE.height * scale;
  return (
    <View ref={box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[styles.thumb, { width, height, borderRadius: Math.min(14, width / 12) }, selected && styles.thumbOn]}>
      {near && (
        <View style={{ position: 'absolute', left: (width - PHONE.width) / 2, top: (height - PHONE.height) / 2, ...PHONE, transform: [{ scale }] }}>
          <ThumbBoundary key={`${item.screen}/${item.scenario}`}>
            <Drawn item={item} renderScreen={renderScreen} />
          </ThumbBoundary>
        </View>
      )}
    </View>
  );
}

export function StateCard({ item, width, renderScreen, onPress, selected = false, small = false }: {
  item: Shown;
  width: number;
  renderScreen: (args: RenderScreenArgs) => React.ReactElement | null;
  onPress: () => void;
  selected?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${item.screenName}, ${item.name}, ${item.kind}`} onPress={onPress} style={{ width }}>
      <Thumb item={item} width={width} renderScreen={renderScreen} selected={selected} />
      <View style={styles.caption}>
        <View style={small ? styles.dotSmall : styles.dotLine}><Dot kind={item.kind} /></View>
        <Text style={[styles.captionText, small && styles.captionSmall]}>{item.name}</Text>
      </View>
    </Pressable>
  );
}

export function SideList({ groups, screen, scenario, onAll, onScreen, onOpen }: {
  groups: [string, Shown[]][];
  screen?: string;
  scenario?: string;
  onAll: () => void;
  onScreen: (screen: string) => void;
  onOpen: (screen: string, scenario: string) => void;
}) {
  const total = groups.reduce((n, [, items]) => n + items.length, 0);
  return (
    <ScrollView style={styles.side} contentContainerStyle={styles.sideContent}>
      <SideRow label="All screens" count={total} on={screen === undefined} onPress={onAll} />
      {groups.map(([name, items]) => (
        <View key={name}>
          <SideRow label={items[0]!.screenName} count={items.length} on={name === screen} onPress={() => onScreen(name)} />
          {name === screen && items.map((s) => (
            <Pressable key={s.scenario} accessibilityRole="link" accessibilityLabel={`Open ${s.name}`} onPress={() => onOpen(name, s.scenario)} style={styles.sideState}>
              <Dot kind={s.kind} />
              <Text style={[styles.sideStateText, s.scenario === scenario && styles.bold]}>{s.name}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function SideRow({ label, count, on, onPress }: { label: string; count: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label}, ${count} states`} onPress={onPress} style={[styles.sideRow, on && styles.sideRowOn]}>
      <Text style={[styles.sideText, on && styles.onDark]}>{label}</Text>
      <Text style={[styles.sideCount, on && styles.onDarkQuiet]}>{count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5 },
  thumb: { overflow: 'hidden', backgroundColor: '#fff', borderWidth: 1, borderColor: '#DFE2E8' },
  thumbOn: { borderWidth: 3, borderColor: INK },
  broken: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF1F1' },
  brokenText: { fontSize: 32, fontWeight: '600', color: '#C62828' },
  caption: { flexDirection: 'row', gap: 7, marginTop: 9 },
  dotLine: { height: 20, justifyContent: 'center' },
  dotSmall: { height: 17, justifyContent: 'center' },
  captionText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500', color: INK },
  captionSmall: { fontSize: 13, lineHeight: 17 },
  side: { width: 232, flexGrow: 0, flexShrink: 0, backgroundColor: '#fff', borderRightWidth: 1, borderRightColor: '#DFE2E8' },
  sideContent: { padding: 12, paddingBottom: 40 },
  sideRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingHorizontal: 10, borderRadius: 8 },
  sideRowOn: { backgroundColor: INK },
  sideText: { flex: 1, fontSize: 15, color: INK },
  sideCount: { fontSize: 13, color: QUIET },
  onDark: { color: '#fff', fontWeight: '600' },
  onDarkQuiet: { color: '#C6CAD3' },
  sideState: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 36, paddingLeft: 20, paddingRight: 8 },
  sideStateText: { flex: 1, fontSize: 14, color: INK },
  bold: { fontWeight: '700' },
});
