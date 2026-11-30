import test from 'node:test';
import assert from 'node:assert/strict';
import { HAPTIC_PATTERNS, triggerHaptic } from './haptics';

test('triggerHaptic dispatches exact vibration patterns for each HapticStyle', () => {
  const calls: Array<number | number[]> = [];
  const mockVibrate = (pattern: number | number[]) => {
    calls.push(pattern);
    return true;
  };

  assert.equal(triggerHaptic('selection', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);
  assert.equal(triggerHaptic('light', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);
  assert.equal(triggerHaptic('medium', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);
  assert.equal(triggerHaptic('success', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);
  assert.equal(triggerHaptic('warning', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);
  assert.equal(triggerHaptic('error', { vibrateFn: mockVibrate, respectReducedMotion: false }), true);

  assert.deepEqual(calls, [
    HAPTIC_PATTERNS.selection,
    HAPTIC_PATTERNS.light,
    HAPTIC_PATTERNS.medium,
    HAPTIC_PATTERNS.success,
    HAPTIC_PATTERNS.warning,
    HAPTIC_PATTERNS.error,
  ]);
});

test('triggerHaptic respects disabled flag and swallows runtime vibrate errors safely', () => {
  let called = false;
  const skipped = triggerHaptic('success', {
    enabled: false,
    respectReducedMotion: false,
    vibrateFn: () => {
      called = true;
      return true;
    },
  });
  assert.equal(skipped, false);
  assert.equal(called, false);

  const threwResult = triggerHaptic('medium', {
    enabled: true,
    respectReducedMotion: false,
    vibrateFn: () => {
      throw new Error('Blocked by policy');
    },
  });
  assert.equal(threwResult, false);
});
