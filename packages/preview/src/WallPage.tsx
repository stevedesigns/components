/** The first page: every state as a live picture, grouped by screen. */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { RenderScreenArgs } from './PreviewApp';
import { Dot, INK, QUIET, SideList, StateCard, useWidth, WIDE } from './StateParts';
import { byScreen, KINDS, matches, type Shown, type StateKind } from './states';

/** Kept by PreviewApp, so coming back from a state finds the wall as it was left. */
export interface WallMemory { search: string; kind: StateKind | null; y: number }

/** React Native's own type for this differs between the apps that share this package. */
type Scroller = { scrollTo?: (to: { y: number; animated: boolean }) => void };

const GAP = 16;

export function WallPage({ states, memory, renderScreen, onOpen, onFlow, gaps, theme }: {
  states: Shown[];
  memory: WallMemory;
  renderScreen: (args: RenderScreenArgs) => React.ReactElement | null;
  onOpen: (screen: string, scenario: string) => void;
  /** Missing when the design has no flow. */
  onFlow?: () => void;
  /** Actions with no design for when they fail. */
  gaps: number;
  theme?: { dark: boolean; onToggle: () => void };
}) {
  const [search, setSearch] = useState(memory.search);
  const [kind, setKind] = useState(memory.kind);
  memory.search = search;
  memory.kind = kind;
  const [pageWidth, onPage] = useWidth();
  const wide = pageWidth >= WIDE;
  const inner = pageWidth - (wide ? 232 + 48 : 32);
  const columns = Math.max(2, Math.floor((inner + GAP) / (168 + GAP)));
  const card = Math.floor((inner - GAP * (columns - 1)) / columns);

  const groups = useMemo(() => byScreen(states), [states]);
  const shown = useMemo(() => byScreen(states.filter((s) => matches(s, search, kind))), [states, search, kind]);

  const scroller = useRef<Scroller | null>(null);
  const tops = useRef<Record<string, number>>({});
  useEffect(() => {
    if (memory.y > 0) scroller.current?.scrollTo?.({ y: memory.y, animated: false });
  }, [memory]);
  const goTo = (screen: string) => {
    setSearch('');
    setKind(null);
    // After the full wall is back, if it was filtered.
    setTimeout(() => scroller.current?.scrollTo?.({ y: Math.max(0, (tops.current[screen] ?? 0) - 12), animated: true }), 50);
  };

  return (
    <View onLayout={onPage} style={styles.page}>
      {wide && <SideList groups={groups} onAll={() => { setSearch(''); setKind(null); scroller.current?.scrollTo?.({ y: 0, animated: true }); }} onScreen={goTo} onOpen={onOpen} />}
      <ScrollView ref={(view: unknown) => { scroller.current = view as Scroller | null; }} onScroll={(e) => { memory.y = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={100} keyboardShouldPersistTaps="handled" style={styles.fill} contentContainerStyle={wide ? styles.contentWide : styles.content}>
        <View style={styles.bar}>
          <TextInput accessibilityLabel="Search states" autoCapitalize="none" autoCorrect={false} onChangeText={setSearch} placeholder="Search states" placeholderTextColor={QUIET} style={styles.search} value={search} />
          <View style={styles.chips}>
            <Chip label="All" on={kind === null} onPress={() => setKind(null)} />
            {KINDS.map((k) => <Chip key={k.kind} kind={k.kind} label={k.plural} on={kind === k.kind} onPress={() => setKind(k.kind)} />)}
          </View>
          <View style={styles.chips}>
            {onFlow && <Pressable accessibilityRole="button" accessibilityLabel="Show flow" onPress={onFlow} style={styles.chip}><Text style={styles.chipText}>Flow</Text></Pressable>}
            {theme && <Pressable accessibilityRole="button" accessibilityLabel="Toggle theme" onPress={theme.onToggle} style={styles.chip}><Text style={styles.chipText}>{theme.dark ? 'Light' : 'Dark'}</Text></Pressable>}
          </View>
        </View>
        {gaps > 0 && onFlow && (
          <Pressable accessibilityRole="button" onPress={onFlow} style={styles.gaps}>
            <Text style={styles.gapsText}>{gaps === 1 ? '1 thing has' : `${gaps} things have`} no design for when {gaps === 1 ? 'it fails' : 'they fail'}. See which ›</Text>
          </Pressable>
        )}
        {shown.map(([screen, items]) => (
          <View key={screen} onLayout={(e) => { tops.current[screen] = e.nativeEvent.layout.y; }} style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>{items[0]!.screenName}</Text>
            <View style={styles.wall}>
              {items.map((s) => <StateCard key={s.scenario} item={s} width={card} renderScreen={renderScreen} onPress={() => onOpen(s.screen, s.scenario)} />)}
            </View>
          </View>
        ))}
        {shown.length === 0 && <Text style={styles.none}>No states match</Text>}
      </ScrollView>
    </View>
  );
}

function Chip({ label, on, kind, onPress }: { label: string; on: boolean; kind?: StateKind; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      {kind && <Dot kind={kind} />}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row', backgroundColor: '#ECEEF2' },
  fill: { flex: 1 },
  content: { padding: 16, paddingBottom: 48 },
  contentWide: { padding: 24, paddingBottom: 64 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  search: { flexGrow: 1, flexBasis: 220, maxWidth: 420, height: 44, paddingHorizontal: 13, fontSize: 16, color: INK, borderWidth: 1, borderColor: '#C6CAD3', borderRadius: 9, backgroundColor: '#fff' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 44, paddingHorizontal: 13, borderWidth: 1, borderColor: '#DFE2E8', borderRadius: 9, backgroundColor: '#fff' },
  chipOn: { backgroundColor: INK, borderColor: INK },
  chipText: { fontSize: 14, fontWeight: '500', color: INK },
  chipTextOn: { color: '#fff' },
  gaps: { marginTop: 16, padding: 12, borderRadius: 10, backgroundColor: '#FFF4D6' },
  gapsText: { fontSize: 14, color: '#6B4A00' },
  section: { marginTop: 28 },
  heading: { marginBottom: 12, fontSize: 21, fontWeight: '600', color: INK },
  wall: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 22 },
  none: { paddingVertical: 40, fontSize: 15, color: QUIET },
});
