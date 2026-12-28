import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export interface ActionEntry {
  id: string;
  name: string;
  value?: unknown;
  ts: number;
}

interface ActionLogContext {
  log: (name: string, value?: unknown) => void;
  entries: ActionEntry[];
  clear: () => void;
}

const Ctx = createContext<ActionLogContext>({
  log: () => {},
  entries: [],
  clear: () => {},
});

export function useActionLog() {
  return useContext(Ctx);
}

let seq = 0;

export function ActionLogProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<ActionEntry[]>([]);

  const log = useCallback((name: string, value?: unknown) => {
    const entry: ActionEntry = { id: `${++seq}`, name, value, ts: Date.now() };
    setEntries((prev) => [entry, ...prev].slice(0, 50));
  }, []);

  const clear = useCallback(() => setEntries([]), []);

  return (
    <Ctx.Provider value={{ log, entries, clear }}>
      {children}
      <ActionToast entries={entries} />
    </Ctx.Provider>
  );
}

function ActionToast({ entries }: { entries: ActionEntry[] }) {
  const latest = entries[0];
  const opacity = useRef(new Animated.Value(0)).current;
  const prevId = useRef<string | null>(null);

  if (latest && latest.id !== prevId.current) {
    prevId.current = latest.id;
    opacity.setValue(1);
    Animated.timing(opacity, {
      toValue: 0,
      duration: 2000,
      delay: 1200,
      useNativeDriver: true,
    }).start();
  }

  if (!latest) return null;

  const label =
    latest.value !== undefined
      ? `${latest.name}(${JSON.stringify(latest.value)})`
      : latest.name;

  return (
    <Animated.View style={[styles.toast, { opacity }]} pointerEvents="none">
      <Text style={styles.toastText}>{label}</Text>
    </Animated.View>
  );
}

export function ActionLogPanel() {
  const { entries, clear } = useActionLog();
  if (entries.length === 0) return null;
  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <Text style={styles.panelTitle}>Actions</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Clear action log" onPress={clear}>
          <Text style={styles.clearBtn}>Clear</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.panelScroll} nestedScrollEnabled>
        {entries.map((e) => (
          <Text key={e.id} style={styles.entry}>
            {e.name}
            {e.value !== undefined ? `  ${JSON.stringify(e.value)}` : ''}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 100 : 60,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.78)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    maxWidth: 360,
  },
  toastText: {
    color: '#fff',
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  panel: {
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    maxHeight: 160,
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  panelTitle: { fontSize: 11, fontWeight: '600', color: '#888', textTransform: 'uppercase', letterSpacing: 0.5 },
  clearBtn: { fontSize: 11, color: '#007AFF' },
  panelScroll: { paddingHorizontal: 12, paddingBottom: 8 },
  entry: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#333',
    paddingVertical: 2,
  },
});
