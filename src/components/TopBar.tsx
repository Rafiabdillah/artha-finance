import { ChevronLeft, ChevronRight, Eye, EyeOff, Menu, Plus } from 'lucide-react';
import type { AppNavTab, CurrencyCode, DisplayStyle, PayCycleConfig, ThemeMode } from '../types/finance';
import {
  formatCurrency,
  formatCompactCycleRangeLabel,
  formatCycleRangeLabel,
  shiftMonthKey,
} from '../utils/finance';
import { useHaptic } from '../hooks/useHaptic';
import { ArthaLogo } from './ArthaLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: AppNavTab;
  activeMonth: string;
  payCycle: PayCycleConfig;
  displayStyle: DisplayStyle;
  theme: ThemeMode;
  netWorth: number;
  currency: CurrencyCode;
  privacyMode: boolean;
  onTogglePrivacy: () => void;
  onChangeMonth: (nextMonth: string) => void;
  onOpenNewTransaction: () => void;
  onOpenMobileMenu: () => void;
}

export const TAB_TITLES: Record<AppNavTab, { title: string; subtitle: string }> = {
  overview: { title: 'Ringkasan Keuangan', subtitle: 'Pantauan arus kas, saldo, dan kesehatan anggaran' },
  transactions: { title: 'Buku Besar Transaksi', subtitle: 'Riwayat lengkap, split kategori, dan impor/ekspor CSV' },
  budgets: { title: 'Anggaran Bulanan', subtitle: 'Kontrol batas pengeluaran kategori dan aturan 50/30/20' },
  accounts: { title: 'Dompet, Investasi & Utang', subtitle: 'Rekening multi-kurs, portofolio aset, kartu kredit, dan utang' },
  goals: { title: 'Target Tabungan & Tagihan', subtitle: 'Progres impian finansial dan jadwal tagihan rutin' },
  calendar: { title: 'Kalender Arus Kas', subtitle: 'Jadwal harian transaksi, tagihan, dan proyeksi saldo akhir' },
  analytics: { title: 'Laporan & Analitik', subtitle: 'Tren 6 bulan, alokasi kategori, dan ketahanan dana' },
  calculators: { title: 'Kalkulator Keuangan', subtitle: '18 simulasi untuk keuangan pribadi, bisnis, investasi & utang' },
  settings: { title: 'Pengaturan & Cadangan', subtitle: 'Tampilan iPhone, ambient cahaya, siklus gajian, aturan otomatis & backup JSON' },
};

export function TopBar({
  activeTab,
  activeMonth,
  payCycle,
  displayStyle,
  theme,
  netWorth,
  currency,
  privacyMode,
  onTogglePrivacy,
  onChangeMonth,
  onOpenNewTransaction,
  onOpenMobileMenu,
}: TopBarProps) {
  const { trigger } = useHaptic();
  const info = TAB_TITLES[activeTab];
  const isIphone = displayStyle === 'iphone';
  const isAmbient = theme === 'ambient-light' || theme === 'ambient-dark';

  const headerBgClass = isAmbient
    ? 'bg-white/65 border-white/60 dark:bg-[#0D1018]/65 dark:border-white/[0.1]'
    : 'bg-[#F2F2F7]/85 border-black/[0.06] dark:bg-black/80 dark:border-white/[0.09]';

  return (
    <header
      className={`sticky top-0 z-30 flex min-h-[54px] sm:min-h-14 items-center justify-between gap-1 border-b px-3 pt-[env(safe-area-inset-top)] backdrop-blur-2xl sm:gap-8 sm:px-6 lg:px-8 ${headerBgClass}`}
    >
      {/* Zone 1: Page Context */}
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <button
          type="button"
          onClick={() => {
            trigger('light');
            onOpenMobileMenu();
          }}
          aria-label="Buka menu navigasi"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-700 hover:bg-black/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.08] lg:hidden shrink-0 -ml-1"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex shrink-0 items-center gap-1.5 sm:hidden">
          <ArthaLogo size={24} className="rounded-[7px]" />
          <span className="hidden min-[400px]:inline font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Artha
          </span>
        </div>
        <div className="hidden min-w-0 sm:block">
          <h1 className="truncate font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white">
            {info.title}
          </h1>
        </div>
      </div>

      {/* Zone 2: Dynamic Island (iPhone mode) or Classic Period Switcher */}
      {isIphone ? (
        <div
          data-tour="dynamic-island"
          aria-label="Dynamic Island Kontrol Periode"
          className="flex items-center gap-1 rounded-full border border-white/15 bg-[#0C0C10] p-1 text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:border-white/18 dark:bg-[#14151C] shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onChangeMonth(shiftMonthKey(activeMonth, -1));
            }}
            aria-label="Bulan sebelumnya"
            className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/12 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-1.5 text-center text-xs font-semibold text-white whitespace-nowrap sm:hidden">
            {formatCompactCycleRangeLabel(activeMonth, payCycle)}
          </span>
          <span className="hidden min-w-[128px] px-2 text-center text-xs font-semibold text-white whitespace-nowrap sm:inline">
            {formatCycleRangeLabel(activeMonth, payCycle)}
          </span>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onChangeMonth(shiftMonthKey(activeMonth, 1));
            }}
            aria-label="Bulan berikutnya"
            className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/12 hover:text-white"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <span className="hidden h-4 w-px bg-white/15 md:inline-block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onTogglePrivacy();
            }}
            aria-label={privacyMode ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
            className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-white/10 md:inline-flex whitespace-nowrap"
          >
            {privacyMode ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            <span className="font-mono-num">
              {formatCurrency(netWorth, currency, privacyMode, true)}
            </span>
          </button>
        </div>
      ) : (
        <div
          data-tour="dynamic-island"
          className="flex items-center gap-0 rounded-full border border-black/[0.06] bg-white/90 p-0.5 dark:border-white/[0.1] dark:bg-[#1C1C1E] shrink-0 sm:gap-0.5"
        >
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onChangeMonth(shiftMonthKey(activeMonth, -1));
            }}
            aria-label="Bulan sebelumnya"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white sm:h-8 sm:w-8"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="px-1.5 text-center text-xs font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap sm:hidden">
            {formatCompactCycleRangeLabel(activeMonth, payCycle)}
          </span>
          <span className="hidden min-w-[136px] px-2.5 text-center text-[13px] font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap sm:inline">
            {formatCycleRangeLabel(activeMonth, payCycle)}
          </span>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              onChangeMonth(shiftMonthKey(activeMonth, 1));
            }}
            aria-label="Bulan berikutnya"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white sm:h-8 sm:w-8"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Zone 3: Install PWA (sm+ when eligible) + Primary Action */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden sm:flex">
          <PWAInstallButton variant="compact" />
        </div>
        <button
          type="button"
          data-tour="quick-add"
          aria-label="Catat transaksi baru"
          onClick={() => {
            trigger('medium');
            onOpenNewTransaction();
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-emerald-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] dark:focus-visible:ring-offset-black whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:text-[13px]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Catat Transaksi</span>
          <span className="hidden min-[400px]:inline sm:hidden">Catat</span>
        </button>
      </div>
    </header>
  );
}
