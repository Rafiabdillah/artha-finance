import type { AmbientPalette, ThemeMode } from '../types/finance';

interface AmbientBackdropProps {
  theme: ThemeMode;
  palette: AmbientPalette;
}

const PALETTE_COLORS: Record<
  AmbientPalette,
  {
    light: [string, string, string];
    dark: [string, string, string];
  }
> = {
  emerald: {
    light: ['rgba(16, 185, 129, 0.22)', 'rgba(14, 165, 233, 0.18)', 'rgba(52, 211, 153, 0.14)'],
    dark: ['rgba(16, 185, 129, 0.28)', 'rgba(56, 189, 248, 0.20)', 'rgba(99, 102, 241, 0.18)'],
  },
  sunset: {
    light: ['rgba(245, 158, 11, 0.20)', 'rgba(251, 113, 133, 0.17)', 'rgba(251, 191, 36, 0.15)'],
    dark: ['rgba(245, 158, 11, 0.24)', 'rgba(244, 63, 94, 0.22)', 'rgba(168, 85, 247, 0.16)'],
  },
  ocean: {
    light: ['rgba(59, 130, 246, 0.21)', 'rgba(99, 102, 241, 0.18)', 'rgba(20, 184, 166, 0.14)'],
    dark: ['rgba(59, 130, 246, 0.28)', 'rgba(99, 102, 241, 0.24)', 'rgba(45, 212, 191, 0.16)'],
  },
};

export function AmbientBackdrop({ theme, palette }: AmbientBackdropProps) {
  if (theme !== 'ambient-light' && theme !== 'ambient-dark') return null;

  const isDark = theme === 'ambient-dark';
  const [c1, c2, c3] = isDark ? PALETTE_COLORS[palette].dark : PALETTE_COLORS[palette].light;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="ambient-orb-a absolute -top-32 -left-24 h-[520px] w-[520px] rounded-full blur-[96px]"
        style={{ background: `radial-gradient(circle, ${c1} 0%, transparent 72%)` }}
      />
      <div
        className="ambient-orb-b absolute top-1/4 -right-28 h-[560px] w-[560px] rounded-full blur-[108px]"
        style={{ background: `radial-gradient(circle, ${c2} 0%, transparent 72%)` }}
      />
      <div
        className="ambient-orb-a absolute -bottom-36 left-1/3 h-[480px] w-[480px] rounded-full blur-[100px]"
        style={{ background: `radial-gradient(circle, ${c3} 0%, transparent 72%)` }}
      />
    </div>
  );
}
