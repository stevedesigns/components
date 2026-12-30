/**
 * Minimal react-native stub for vitest/jsdom tests in packages/preview.
 * Maps core layout components to their DOM equivalents via react-dom.
 */
import React from 'react';

const View = ({ style: _s, onLayout: _l, accessibilityElementsHidden: _a, importantForAccessibility: _i, pointerEvents: _e, ...p }: Record<string, unknown>) =>
  React.createElement('div', { 'data-rn': 'View', ...p });

const Text = ({ style: _s, numberOfLines: _n, selectable: _t, ...p }: Record<string, unknown>) =>
  React.createElement('span', { 'data-rn': 'Text', ...p });

const ScrollView = ({ style: _s, contentContainerStyle: _c, nestedScrollEnabled: _n, horizontal: _h, showsHorizontalScrollIndicator: _x, scrollEventThrottle: _t, keyboardShouldPersistTaps: _k, ref: _r, ...p }: Record<string, unknown>) =>
  React.createElement('div', { 'data-rn': 'ScrollView', ...p });

const SafeAreaView = ({ style: _s, ...p }: Record<string, unknown>) =>
  React.createElement('div', { 'data-rn': 'SafeAreaView', ...p });

const Pressable = ({ style, onPress, ...p }: Record<string, unknown>) => {
  const resolvedStyle = typeof style === 'function' ? style({ pressed: false }) : style;
  return React.createElement('button', { onClick: onPress, 'data-rn': 'Pressable', ...p });
};

const Animated = {
  View: View,
  Text: Text,
  Value: class {
    _value: number;
    constructor(v: number) { this._value = v; }
    setValue(v: number) { this._value = v; }
  },
  timing: () => ({ start: (cb?: () => void) => cb?.() }),
};

const StyleSheet = {
  create: <T extends object>(s: T): T => s,
  flatten: (s: unknown) => s,
};

const Platform = {
  OS: 'web' as const,
  select: (obj: Record<string, unknown>) => obj.web ?? obj.default,
};

const Appearance = {
  setColorScheme: () => {},
};

function useColorScheme() { return 'light' as const; }
function useWindowDimensions() { return { width: window.innerWidth, height: window.innerHeight, scale: 1, fontScale: 1 }; }

const TextInput = ({ style: _s, autoCorrect: _a, placeholderTextColor: _p, value, onChangeText, ...p }: Record<string, unknown>) =>
  React.createElement('input', { value: String(value ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement>) => (onChangeText as ((t: string) => void))?.(e.target.value), 'data-rn': 'TextInput', ...p });

export {
  View,
  Text,
  ScrollView,
  SafeAreaView,
  Pressable,
  TextInput,
  Animated,
  StyleSheet,
  Platform,
  Appearance,
  useColorScheme,
  useWindowDimensions,
};

export default {
  View, Text, ScrollView, SafeAreaView, Pressable, TextInput,
  Animated, StyleSheet, Platform, Appearance, useColorScheme, useWindowDimensions,
};
