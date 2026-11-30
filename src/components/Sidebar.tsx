import React from 'react';
import {
  Aperture,
  ArrowLeftRight,
  BarChart3,
  Calculator,
  CalendarDays,
  Eye,
  EyeOff,
  LayoutDashboard,
  Moon,
  MoonStar,
  PieChart,
  Settings,
  Smartphone,
  Sun,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type { AppNavTab, CurrencyCode, DisplayStyle, ThemeMode } from '../types/finance';
import { formatCurrency } from '../utils/finance';
import { useHaptic } from '../hooks/useHaptic';
import { ArthaLogo } from './ArthaLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: AppNavTab;
  onSelectTab: (tab: AppNavTab) => void;
  netWorth: number;
  currency: CurrencyCode;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  theme: ThemeMode;
  onCycleTheme: () => void;
  displayStyle: DisplayStyle;
  onToggleDisplayStyle: () => void;
  userName: string;
  userTitle?: string;
  userAvatar?: string;
  userAvatarColor?: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  groupLabel: string;
  items: Array<{ id: AppNavTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Utama',
    items: [
      { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
      { id: 'budgets', label: 'Anggaran', icon: PieChart },
      { id: 'accounts', label: 'Dompet & Aset', icon: Wallet },
    ],
  },
  {
    groupLabel: 'Perencanaan',
    items: [
      { id: 'goals', label: 'Target & Tagihan', icon: Target },
      { id: 'calendar', label: 'Kalender', icon: CalendarDays },
      { id: 'analytics', label: 'Laporan', icon: BarChart3 },
    ],
  },
  {
    groupLabel: 'Alat & Sistem',
    items: [
      { id: 'calculators', label: 'Kalkulator', icon: Calculator },
      { id: 'settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const THEME_LABELS: Record<ThemeMode, string> = {
  light: 'Mode Terang (ganti tema)',
  'ambient-light': 'Mode Ambient Cahaya (ganti tema)',
  dark: 'Mode Gelap (ganti tema)',
  'ambient-dark': 'Mode Ambient Malam (ganti tema)',
};

export function Sidebar({
  activeTab,
  onSelectTab,
  netWorth,
  currency,
  privacyMode,
  onTogglePrivacy,
  theme,
  onCycleTheme,
  displayStyle,
  onToggleDisplayStyle,
  userName,
  userTitle,
  userAvatar,
  userAvatarColor = '#059669',
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { trigger } = useHaptic();
  const [imgError, setImgError] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(() => window.matchMedia('(max-width: 1023px)').matches);
  const asideRef = React.useRef<HTMLElement | null>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const avatarSrc = userAvatar?.startsWith('/images/')
    ? `${import.meta.env.BASE_URL}${userAvatar.slice(1)}`
    : userAvatar;

  React.useEffect(() => {
    setImgError(false);
  }, [userAvatar]);

  React.useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  React.useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        document.querySelector<HTMLButtonElement>('[aria-label="Buka menu navigasi"]')?.focus();
        onCloseMobile();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = Array.from(asideRef.current?.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex="0"]') ?? []);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobile, mobileOpen, onCloseMobile]);

  const handleCloseMobile = () => {
    if (isMobile) {
      document.querySelector<HTMLButtonElement>('[aria-label="Buka menu navigasi"]')?.focus();
    }
    onCloseMobile();
  };

  const handleNav = (id: AppNavTab) => {
    trigger('selection');
    onSelectTab(id);
    handleCloseMobile();
  };

  const isIphone = displayStyle === 'iphone';
  const isAmbient = theme === 'ambient-light' || theme === 'ambient-dark';

  const asideSurfaceClass = isAmbient
    ? 'bg-white/70 border-white/65 dark:bg-[#12151E]/72 dark:border-white/[0.11]'
    : 'bg-[#FBFBFD]/95 border-black/[0.06] dark:bg-[#141416]/95 dark:border-white/[0.09]';

  const desktopIphoneClass = isIphone
    ? 'lg:sticky lg:top-3 lg:my-3 lg:ml-3 lg:h-[calc(100vh-1.5rem)] lg:rounded-[26px] lg:border lg:shadow-[0_14px_38px_rgba(15,23,42,0.06)] dark:lg:shadow-[0_14px_38px_rgba(0,0,0,0.45)]'
    : 'lg:sticky lg:top-0 lg:h-screen lg:border-r';

  const renderThemeIcon = () => {
    if (theme === 'light') return <Sun className="h-4 w-4" />;
    if (theme === 'ambient-light') return <Aperture className="h-4 w-4 text-emerald-600" />;
    if (theme === 'dark') return <Moon className="h-4 w-4" />;
    return <MoonStar className="h-4 w-4 text-[#30D158]" />;
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={handleCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        ref={asideRef}
        className={`fixed inset-y-0 left-0 z-50 flex w-[236px] shrink-0 flex-col border-r backdrop-blur-2xl transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] lg:translate-x-0 ${asideSurfaceClass} ${desktopIphoneClass} ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi Utama"
        aria-hidden={isMobile && !mobileOpen}
        aria-modal={isMobile && mobileOpen ? true : undefined}
        role={isMobile ? 'dialog' : undefined}
        inert={isMobile && !mobileOpen}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between px-4">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <ArthaLogo size={34} className="shadow-sm shadow-emerald-600/20 rounded-[9px]" />
            <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              Artha
            </span>
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleCloseMobile}
            aria-label="Tutup menu navigasi"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Inset Net Worth Readout */}
        <div className="ios-card mx-3 mb-2 px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Kekayaan Bersih
            </span>
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                onTogglePrivacy();
              }}
              aria-label={privacyMode ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-black/[0.05] hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              {privacyMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
          <p className="mt-0.5 font-mono-num text-[17px] font-bold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(netWorth, currency, privacyMode)}
          </p>
        </div>

        {/* Grouped Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="Menu Keuangan">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel}>
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-tight text-slate-400 dark:text-zinc-500">
                {group.groupLabel}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                        active
                          ? 'bg-emerald-600/12 font-semibold text-emerald-700 dark:bg-[#30D158]/16 dark:text-[#30D158]'
                          : 'font-medium text-slate-600 hover:bg-black/[0.04] hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-emerald-600 dark:text-[#30D158]' : 'text-slate-400 dark:text-zinc-500'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile & Quick Appearance Controls */}
        <div className="space-y-2 border-t border-black/[0.06] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/[0.09]">
          <div className="flex justify-center empty:hidden">
            <PWAInstallButton variant="compact" />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/[0.03] px-2.5 py-2 dark:bg-white/[0.05]">
            <button
              type="button"
              onClick={() => handleNav('settings')}
              title="Buka Pengaturan Profil"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-xl text-left transition-opacity hover:opacity-85"
            >
              {userAvatar && !imgError ? (
                <img
                  src={avatarSrc}
                  alt={userName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-8 w-8 shrink-0 rounded-full border border-black/[0.08] object-cover dark:border-white/[0.12]"
                />
              ) : (
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                  style={{ backgroundColor: userAvatarColor }}
                >
                  {(userName || 'A')
                    .trim()
                    .split(/\s+/)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-slate-900 dark:text-white">
                  {userName || 'Pengguna Artha'}
                </p>
                <p className="truncate text-[10.5px] text-slate-500 dark:text-zinc-400">
                  {userTitle?.trim() ? userTitle : `${isIphone ? 'iPhone' : 'Standar'} · ${currency}`}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  onToggleDisplayStyle();
                }}
                aria-label={isIphone ? 'Ubah ke tampilan Standar' : 'Ubah ke tampilan iPhone'}
                title={isIphone ? 'Gaya iPhone aktif' : 'Gaya Standar aktif'}
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors ${
                  isIphone
                    ? 'bg-emerald-600/15 text-emerald-700 dark:bg-[#30D158]/20 dark:text-[#30D158]'
                    : 'bg-white text-slate-500 shadow-xs hover:text-slate-900 dark:bg-[#2C2C2E] dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  onCycleTheme();
                }}
                aria-label={THEME_LABELS[theme]}
                title={THEME_LABELS[theme]}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-600 shadow-xs transition-colors hover:text-slate-900 dark:bg-[#2C2C2E] dark:text-zinc-300 dark:hover:text-white"
              >
                {renderThemeIcon()}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
