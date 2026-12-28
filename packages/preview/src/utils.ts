/**
 * Pure utility functions extracted for testability.
 * No react-native or React imports here.
 */

/** Parse a URL path like /Screen/scenario into a route object. */
export function parsePath(path: string): { screen: string; scenario: string } | null {
  const parts = path.replace(/^\//, '').split('/');
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return { screen: parts[0], scenario: parts[1] };
  }
  return null;
}

/** Stable string key for a route (used as error boundary resetKey). */
export function routeKey(r: { screen: string; scenario: string } | null): string {
  return r ? `${r.screen}/${r.scenario}` : '/';
}

/** Extract the first non-empty line from an error string. */
export function firstErrorLine(text: string): string {
  return text.split('\n').find((l) => l.trim()) ?? 'Build failed';
}

/**
 * Map an action prop name (camelCase, with "on" prefix) to a model field name.
 * onUpdateAmount → updateAmount
 */
export function actionToField(propName: string): string {
  if (propName.startsWith('on') && propName.length > 2) {
    return propName.charAt(2).toLowerCase() + propName.slice(3);
  }
  return propName;
}

/**
 * Compute new buildRevision: increment when status transitions to 'ok' from non-ok.
 * Returns the same revision if no transition.
 */
export function nextBuildRevision(
  prevState: 'building' | 'ok' | 'error' | null,
  nextState: 'building' | 'ok' | 'error',
  currentRevision: number,
): number {
  if (nextState === 'ok' && prevState !== null && prevState !== 'ok') {
    return currentRevision + 1;
  }
  return currentRevision;
}
