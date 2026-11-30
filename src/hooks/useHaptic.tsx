import React from 'react';
import {
  isHapticSupported,
  triggerHaptic,
  type HapticStyle,
} from '../utils/haptics';

interface HapticContextValue {
  enabled: boolean;
  supported: boolean;
  trigger: (style?: HapticStyle) => boolean;
}

const HapticContext = React.createContext<HapticContextValue | null>(null);

interface HapticProviderProps {
  enabled: boolean;
  children: React.ReactNode;
}

export function HapticProvider({ enabled, children }: HapticProviderProps) {
  const supported = React.useMemo(() => isHapticSupported(), []);

  const trigger = React.useCallback(
    (style: HapticStyle = 'light') => triggerHaptic(style, { enabled }),
    [enabled]
  );

  const value = React.useMemo(
    () => ({ enabled, supported, trigger }),
    [enabled, supported, trigger]
  );

  return <HapticContext.Provider value={value}>{children}</HapticContext.Provider>;
}

export function useHaptic(overrideEnabled?: boolean): HapticContextValue {
  const ctx = React.useContext(HapticContext);
  const supported = React.useMemo(() => isHapticSupported(), []);

  return React.useMemo(() => {
    if (ctx && overrideEnabled === undefined) return ctx;
    const effectiveEnabled = overrideEnabled ?? ctx?.enabled ?? true;
    return {
      enabled: effectiveEnabled,
      supported: ctx?.supported ?? supported,
      trigger: (style: HapticStyle = 'light') =>
        triggerHaptic(style, { enabled: effectiveEnabled }),
    };
  }, [ctx, overrideEnabled, supported]);
}
