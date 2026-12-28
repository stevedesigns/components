import { describe, expect, it } from 'vitest';
import { parsePath, routeKey, firstErrorLine, actionToField, nextBuildRevision } from './utils';

// ---------------------------------------------------------------------------
// parsePath
// ---------------------------------------------------------------------------

describe('parsePath', () => {
  it('parses /Screen/scenario', () => {
    expect(parsePath('/MessageCompose/empty')).toEqual({ screen: 'MessageCompose', scenario: 'empty' });
  });

  it('parses path without leading slash', () => {
    expect(parsePath('MessageReview/review')).toEqual({ screen: 'MessageReview', scenario: 'review' });
  });

  it('returns null for root path', () => {
    expect(parsePath('/')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parsePath('')).toBeNull();
  });

  it('returns null for single segment', () => {
    expect(parsePath('/Screen')).toBeNull();
  });

  it('uses the first two segments, ignores the rest', () => {
    expect(parsePath('/Screen/scenario/extra')).toEqual({ screen: 'Screen', scenario: 'scenario' });
  });

  it('returns null when first segment is empty', () => {
    // Technically can't happen from browser but guard it
    expect(parsePath('//scenario')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// routeKey
// ---------------------------------------------------------------------------

describe('routeKey', () => {
  it('returns / for null route', () => {
    expect(routeKey(null)).toBe('/');
  });

  it('returns Screen/scenario for a route', () => {
    expect(routeKey({ screen: 'MessageCompose', scenario: 'filled' })).toBe('MessageCompose/filled');
  });

  it('produces different keys for different routes', () => {
    const a = routeKey({ screen: 'A', scenario: 'x' });
    const b = routeKey({ screen: 'B', scenario: 'x' });
    expect(a).not.toBe(b);
  });

  it('produces different keys for same screen, different scenario', () => {
    const a = routeKey({ screen: 'A', scenario: 'x' });
    const b = routeKey({ screen: 'A', scenario: 'y' });
    expect(a).not.toBe(b);
  });
});

// ---------------------------------------------------------------------------
// firstErrorLine
// ---------------------------------------------------------------------------

describe('firstErrorLine', () => {
  it('returns the first non-empty line', () => {
    expect(firstErrorLine('line one\nline two\nline three')).toBe('line one');
  });

  it('skips leading empty lines', () => {
    expect(firstErrorLine('\n\nerror message\nmore')).toBe('error message');
  });

  it('returns "Build failed" for empty string', () => {
    expect(firstErrorLine('')).toBe('Build failed');
  });

  it('returns "Build failed" for whitespace-only string', () => {
    expect(firstErrorLine('   \n\n  ')).toBe('Build failed');
  });

  it('handles single-line error', () => {
    expect(firstErrorLine('Schema error: unknown field "foo"')).toBe('Schema error: unknown field "foo"');
  });

  it('extracts first line from multi-line validation error with paths', () => {
    const err = 'Validation failed\n  at screens.MyScreen.actions[0]: unknown token "INVALID"\n  allowed: SUBMIT, CANCEL';
    expect(firstErrorLine(err)).toBe('Validation failed');
  });
});

// ---------------------------------------------------------------------------
// actionToField
// ---------------------------------------------------------------------------

describe('actionToField', () => {
  it('strips on prefix and lowercases first char', () => {
    expect(actionToField('onUpdateAmount')).toBe('updateAmount');
  });

  it('handles single word', () => {
    expect(actionToField('onSubmit')).toBe('submit');
  });

  it('handles no on prefix', () => {
    expect(actionToField('someField')).toBe('someField');
  });

  it('handles on alone (edge case)', () => {
    expect(actionToField('on')).toBe('on');
  });
});

// ---------------------------------------------------------------------------
// nextBuildRevision
// ---------------------------------------------------------------------------

describe('nextBuildRevision', () => {
  it('increments when transitioning from error to ok', () => {
    expect(nextBuildRevision('error', 'ok', 0)).toBe(1);
  });

  it('increments when transitioning from building to ok', () => {
    expect(nextBuildRevision('building', 'ok', 3)).toBe(4);
  });

  it('does NOT increment when staying ok', () => {
    expect(nextBuildRevision('ok', 'ok', 5)).toBe(5);
  });

  it('does NOT increment when first status is null (initial load)', () => {
    expect(nextBuildRevision(null, 'ok', 0)).toBe(0);
  });

  it('does NOT increment when going to error', () => {
    expect(nextBuildRevision('ok', 'error', 2)).toBe(2);
  });

  it('does NOT increment when going to building', () => {
    expect(nextBuildRevision('ok', 'building', 2)).toBe(2);
  });
});
