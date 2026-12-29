/** The Flow page: a map of every screen, and a closer view of one screen's states. */
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { actionWords, moveWords, screensDiagram, statesDiagram, type Arrow, type Box } from './flowLayout';
import type { FlowGraph, Scenario } from './types';

const LINE = '#8a93a3';

/** Lines are thin rotated Views, so the diagram needs no SVG library on any platform. */
function ArrowLine({ arrow }: { arrow: Arrow }) {
  const { points } = arrow;
  const end = points[points.length - 1]!;
  const before = points[points.length - 2]!;
  const angle = Math.atan2(end.y - before.y, end.x - before.x);
  return (
    <>
      {points.slice(1).map((p, i) => {
        const q = points[i]!;
        const length = Math.hypot(p.x - q.x, p.y - q.y) + 1;
        return (
          <View
            key={i}
            style={{ position: 'absolute', left: (p.x + q.x) / 2 - length / 2, top: (p.y + q.y) / 2 - 0.75, width: length, height: 1.5, backgroundColor: LINE, transform: [{ rotate: `${Math.atan2(p.y - q.y, p.x - q.x)}rad` }] }}
          />
        );
      })}
      <View style={{ position: 'absolute', left: end.x - 4 * Math.cos(angle) - 4, top: end.y - 4 * Math.sin(angle) - 4, width: 8, height: 8, borderTopWidth: 2, borderRightWidth: 2, borderColor: LINE, transform: [{ rotate: `${angle + Math.PI / 4}rad` }] }} />
    </>
  );
}

export function FlowPage({
  flow,
  screen,
  scenarios,
  onOpen,
  onBack,
}: {
  flow: FlowGraph;
  /** null shows every screen. */
  screen: string | null;
  scenarios: Scenario[];
  onOpen: (screen: string, scenario: string) => void;
  onBack: () => void;
}) {
  const diagram = useMemo(() => (screen ? statesDiagram(flow, screen) : screensDiagram(flow)), [flow, screen]);
  const shown = flow.screens.filter((s) => screen === null || s.name === screen);
  const showFlow = (name: string | null) => onOpen('flow', name ?? 'all');
  const press = (box: Box) => {
    if (box.kind === 'screen') return showFlow(box.screen);
    const example = scenarios.find((s) => s.screen === box.screen && s.state === box.state);
    if (example) onOpen(example.screen, example.scenario);
  };

  // The written list: each move once, with every state it starts from.
  const rows = useMemo(() => {
    const byMove = new Map<string, { text: string; to: string; from: string[] }>();
    for (const m of flow.moves) {
      if (screen === null || m.from.screen !== screen) continue;
      const to = m.to.screen === screen ? (m.to.state ?? m.to.screen) : [m.to.screen, m.to.state].filter(Boolean).join(' / ');
      const key = JSON.stringify([m.action, m.to, m.when]);
      const row = byMove.get(key) ?? { text: moveWords(m, false), to, from: [] };
      row.from.push(m.from.state);
      byMove.set(key, row);
    }
    return [...byMove.values()];
  }, [flow, screen]);

  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to scenario index" onPress={onBack}>
          <Text style={styles.link}>← Index</Text>
        </Pressable>
        <Text style={styles.title}>Flow</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipsContent}>
        {[null, ...flow.screens.map((s) => s.name)].map((name) => (
          <Pressable
            key={name ?? 'all'}
            accessibilityRole="button"
            accessibilityLabel={`Show flow for ${name ?? 'all screens'}`}
            onPress={() => showFlow(name)}
            style={[styles.chip, name === screen && styles.chipOn]}
          >
            <Text style={[styles.chipText, name === screen && styles.chipTextOn]}>{name ?? 'All screens'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView style={styles.fill} contentContainerStyle={styles.page}>
        {flow.moves.length === 0 ? (
          <Text style={styles.hint}>No moves in this design yet. Add “on” to its screens to say where each tap leads.</Text>
        ) : (
          <ScrollView horizontal contentContainerStyle={styles.canvas}>
            <View style={{ width: diagram.width, height: diagram.height }}>
              {diagram.arrows.map((a) => <ArrowLine key={`${a.from}>${a.to}`} arrow={a} />)}
              {diagram.arrows.map((a) => (
                <View key={`${a.from}>${a.to}`} style={[styles.label, { left: a.x - a.width / 2, top: a.y - a.height / 2, width: a.width, height: a.height }]}>
                  {a.labels.map((l) => <Text key={l} numberOfLines={1} style={styles.labelText}>{l}</Text>)}
                </View>
              ))}
              {diagram.boxes.map((b) => (
                <Pressable
                  key={b.id}
                  accessibilityRole="button"
                  accessibilityLabel={b.kind === 'state' ? `Open state ${b.label}` : b.kind === 'screen' ? `Show screen ${b.label}` : b.label}
                  disabled={b.kind === 'several'}
                  onPress={() => press(b)}
                  style={[styles.box, b.kind === 'screen' && styles.boxScreen, b.kind === 'several' && styles.boxSeveral, { left: b.x - b.width / 2, top: b.y - b.height / 2, width: b.width, height: b.height }]}
                >
                  <Text numberOfLines={1} style={[styles.boxText, b.kind === 'screen' && styles.onDark]}>{b.label}</Text>
                  {b.detail ? <Text numberOfLines={1} style={[styles.boxDetail, b.kind === 'screen' && styles.onDarkQuiet]}>{b.detail}</Text> : null}
                </Pressable>
              ))}
            </View>
          </ScrollView>
        )}
        <View style={styles.notes}>
          {shown.filter((s) => s.noFailure?.length).map((s) => (
            <View key={s.name} style={styles.gap}>
              <Text style={styles.gapTitle}>{s.name}: no design for when these fail</Text>
              <Text style={styles.rowText}>{s.noFailure!.map(actionWords).join(', ')}</Text>
            </View>
          ))}
          {rows.map((r) => (
            <View key={`${r.text}>${r.to}`} style={styles.row}>
              <Text style={styles.rowText}>{r.text} → {r.to}</Text>
              <Text style={styles.rowFrom}>from {r.from.join(', ')}</Text>
            </View>
          ))}
          {shown.filter((s) => s.unmapped.length > 0).map((s) => (
            <Text key={s.name} style={styles.hint}>{s.name}, no move set: {s.unmapped.map(actionWords).join(', ')}</Text>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e8e8e8' },
  link: { fontSize: 14, color: '#007AFF' },
  title: { fontSize: 13, fontWeight: '700', color: '#333' },
  chips: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  chipsContent: { flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: '#f0f0f0' },
  chipOn: { backgroundColor: '#007AFF' },
  chipText: { fontSize: 12, color: '#555' },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  page: { paddingBottom: 40 },
  canvas: { flexGrow: 1, justifyContent: 'center' },
  box: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: '#17181C', backgroundColor: '#fff' },
  boxScreen: { backgroundColor: '#17181C' },
  boxSeveral: { borderStyle: 'dashed', borderColor: LINE },
  boxText: { fontSize: 14, fontWeight: '600', color: '#17181C' },
  boxDetail: { fontSize: 11, color: '#6C717C' },
  onDark: { color: '#fff' },
  onDarkQuiet: { color: '#c9cdd5' },
  label: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  labelText: { fontSize: 11, lineHeight: 16, color: '#3b4250' },
  notes: { paddingHorizontal: 16, gap: 10 },
  gap: { gap: 2, padding: 12, borderRadius: 8, backgroundColor: '#FFF4D6' },
  gapTitle: { fontSize: 13, fontWeight: '600', color: '#6B4A00' },
  row: { gap: 1 },
  rowText: { fontSize: 13, color: '#17181C' },
  rowFrom: { fontSize: 12, color: '#6C717C' },
  hint: { fontSize: 12, color: '#6C717C', padding: 4 },
});
