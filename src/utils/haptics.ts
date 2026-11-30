export type HapticStyle = 'selection' | 'light' | 'medium' | 'success' | 'warning' | 'error';

/**
 * iOS Taptic Engine-inspired vibration patterns (in milliseconds) for
 * browsers supporting navigator.vibrate().
 */
export const HAPTIC_PATTERNS: Record<HapticStyle, number | number[]> = {
  selection: 6,
  light: 10,
  medium: 16,
  success: [10, 32, 18],
  warning: [14, 40, 14],
  error: [24, 38, 24, 38, 16],
};

export interface TriggerHapticOptions {
  enabled?: boolean;
  respectReducedMotion?: boolean;
  vibrateFn?: (pattern: number | number[]) => boolean;
}

export function isHapticSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function triggerHaptic(
  style: HapticStyle = 'light',
  options: TriggerHapticOptions = {}
): boolean {
  const { enabled = true, respectReducedMotion = true, vibrateFn } = options;
  if (!enabled) return false;
  if (respectReducedMotion && isReducedMotionPreferred()) return false;

  const pattern = HAPTIC_PATTERNS[style];
  const invoke =
    vibrateFn ??
    (isHapticSupported() ? (pat: number | number[]) => navigator.vibrate(pat) : null);

  if (!invoke) return false;

  try {
    return Boolean(invoke(pattern));
  } catch {
    return false;
  }
}
