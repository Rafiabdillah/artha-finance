import { createEmptyFinanceState, createInitialFinanceState } from '../data/seedData';
import { normalizePayCycle } from './finance';
import type {
  AmbientPalette,
  AppNavTab,
  CurrencyCode,
  DisplayStyle,
  FinanceState,
  PayCycleConfig,
  ThemeMode,
} from '../types/finance';

export const AVATAR_COLOR_OPTIONS = [
  '#059669',
  '#0284C7',
  '#4F46E5',
  '#D97706',
  '#E11D48',
  '#0D9488',
] as const;

export const ROLE_SUGGESTIONS = [
  'Karyawan Swasta',
  'Freelancer / Kreator',
  'Wirausaha',
  'Mahasiswa',
  'Product Designer',
  'Software Engineer',
] as const;

export interface OnboardingProfileInput {
  userName: string;
  userTitle: string;
  userEmail: string;
  userBio: string;
  userAvatar: string;
  userAvatarColor: string;
  currency: CurrencyCode;
  payCycle: PayCycleConfig;
  monthlyIncomeTarget: number;
  savingsTargetPct: number;
  emergencyFundMonths: number;
  theme: ThemeMode;
  displayStyle: DisplayStyle;
  ambientPalette: AmbientPalette;
  initialBankBalance: number;
  initialCashBalance: number;
  startTourAfter: boolean;
}

export function getUserInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'A';
  return cleaned
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function validateOnboardingProfile(input: {
  userName: string;
  monthlyIncomeTarget?: number;
}): string | null {
  const cleanedName = input.userName.trim();
  if (cleanedName.length < 2) {
    return 'Masukkan nama panggilan atau nama lengkap minimal 2 karakter.';
  }
  if (
    typeof input.monthlyIncomeTarget === 'number' &&
    (!Number.isFinite(input.monthlyIncomeTarget) || input.monthlyIncomeTarget < 0)
  ) {
    return 'Target pemasukan bulanan tidak boleh negatif.';
  }
  return null;
}

export function buildOnboardedFinanceState(
  input: OnboardingProfileInput,
  startMode: 'empty' | 'demo'
): FinanceState {
  const base = startMode === 'empty' ? createEmptyFinanceState() : createInitialFinanceState();
  const cleanName = input.userName.trim() || 'Pengguna Artha';
  const cleanTitle = input.userTitle.trim() || 'Perencana Keuangan Pribadi';
  const cleanEmail = input.userEmail.trim();
  const cleanBio = input.userBio.trim();
  const payCycle = normalizePayCycle(input.payCycle);
  const cleanIncomeTarget = Math.max(0, Math.round(input.monthlyIncomeTarget || 0));
  const cleanSavingsPct = Math.max(5, Math.min(80, Math.round(input.savingsTargetPct || 20)));
  const cleanEmergencyMonths = Math.max(3, Math.min(24, Math.round(input.emergencyFundMonths || 6)));

  const nextAccounts =
    startMode === 'empty'
      ? base.accounts.map((acc) => {
          if (acc.id === 'acc_utama') {
            return {
              ...acc,
              currency: input.currency,
              balance: Math.max(0, Math.round(input.initialBankBalance || 0)),
            };
          }
          if (acc.id === 'acc_tunai') {
            return {
              ...acc,
              currency: input.currency,
              balance: Math.max(0, Math.round(input.initialCashBalance || 0)),
            };
          }
          return acc;
        })
      : base.accounts;

  return {
    ...base,
    accounts: nextAccounts,
    settings: {
      ...base.settings,
      userName: cleanName,
      userTitle: cleanTitle,
      userEmail: cleanEmail,
      userBio: cleanBio,
      userAvatar: input.userAvatar,
      userAvatarColor: input.userAvatarColor || '#059669',
      currency: input.currency,
      cycleStartDay: payCycle.frequency === 'monthly' ? payCycle.dayOfMonth : 1,
      payCycle,
      monthlyIncomeTarget: cleanIncomeTarget,
      savingsTargetPct: cleanSavingsPct,
      emergencyFundMonths: cleanEmergencyMonths,
      theme: input.theme,
      displayStyle: input.displayStyle,
      ambientPalette: input.ambientPalette,
      isSampleData: startMode === 'demo',
      hasCompletedOnboarding: true,
      hasCompletedTour: !input.startTourAfter,
    },
  };
}

export interface GuidedTourStep {
  id: string;
  tab: AppNavTab;
  selector: string;
  mobileSelector?: string;
  badge: string;
  title: string;
  description: string;
  tip: string;
}

export const TOUR_STEPS: GuidedTourStep[] = [
  {
    id: 'period-island',
    tab: 'overview',
    selector: '[data-tour="dynamic-island"]',
    badge: 'Langkah 1 · Navigasi Cepat',
    title: 'Dynamic Island & Kontrol Siklus',
    description:
      'Ganti bulan atau siklus gajian dengan panah kiri/kanan. Di layar desktop, ketuk nominal saldo di dalam island untuk menyembunyikan atau menampilkan angka kekayaan Anda secara instan.',
    tip: 'Pilih siklus bulanan tanggal 1–31 atau interval harian sampai 90 hari di menu Pengaturan.',
  },
  {
    id: 'quick-add',
    tab: 'overview',
    selector: '[data-tour="quick-add"]',
    badge: 'Langkah 2 · Pencatatan Kilat',
    title: 'Catat Pemasukan, Keluar & Transfer',
    description:
      'Gunakan tombol utama ini kapan saja untuk mencatat transaksi baru. Tersedia chip nominal cepat, auto-deteksi kategori dari nama merchant, hingga fitur Split ke beberapa kategori.',
    tip: 'Pindah dana antar rekening memakai tipe Transfer agar tidak dihitung sebagai pengeluaran.',
  },
  {
    id: 'kpi-overview',
    tab: 'overview',
    selector: '[data-tour="kpi-strip"]',
    badge: 'Langkah 3 · Ringkasan Kekayaan',
    title: 'Pantau Kekayaan Bersih & Arus Kas',
    description:
      'Empat kartu metrik utama menampilkan Kekayaan Bersih (aset dikurangi utang), total pemasukan, rata-rata pengeluaran harian, serta rasio tabungan Anda dibanding target ideal.',
    tip: 'Geser ke bawah di Ringkasan untuk melihat grafik 6 bulan dan alokasi anggaran 50/30/20.',
  },
  {
    id: 'ledger-tools',
    tab: 'transactions',
    selector: '[data-tour="transactions-toolbar"]',
    badge: 'Langkah 4 · Buku Besar',
    title: 'Cari, Filter & Impor Mutasi CSV',
    description:
      'Temukan riwayat transaksi berdasarkan nama merchant, #tag, rentang tanggal, atau rekening. Anda juga bisa mengimpor file mutasi CSV atau mengekspor laporan kapan saja.',
    tip: 'Gunakan kotak centang pada daftar transaksi untuk menghapus beberapa catatan sekaligus.',
  },
  {
    id: 'accounts-wealth',
    tab: 'accounts',
    selector: '[data-tour="accounts-wealth"]',
    badge: 'Langkah 5 · Dompet & Portofolio',
    title: 'Rekening Multi-Kurs, Investasi & Utang',
    description:
      'Kelola tabungan bank, e-wallet, kartu kredit, hingga aset saham, reksadana, dan emas dalam satu layar. Tersedia juga fitur rekonsiliasi saldo untuk mencocokkan mutasi bank nyata.',
    tip: 'Aktifkan atau nonaktifkan penghitungan rekening tertentu ke dalam total Kekayaan Bersih.',
  },
  {
    id: 'calculators',
    tab: 'calculators',
    selector: '[data-tour="calculators-tabs"]',
    badge: 'Langkah 6 · Simulasi Finansial',
    title: '18 Kalkulator Perencanaan Keuangan',
    description:
      'Simulasikan dana darurat, pensiun, KPR, zakat, target tabungan, inflasi, hingga harga jual, margin, arus kas, ROI, dan ekonomi pelanggan bisnis.',
    tip: 'Gunakan filter Personal atau Bisnis dan cari kalkulator sesuai kebutuhan Anda.',
  },
  {
    id: 'appearance-backup',
    tab: 'settings',
    selector: '[data-tour="settings-appearance"]',
    badge: 'Langkah 7 · Personalisasi & Cadangan',
    title: 'Tema Ambient Cahaya, Gaya iPhone & Backup',
    description:
      'Ubah suasana aplikasi dengan efek kaca buram Ambient Cahaya, aktifkan getaran haptik ala iOS, sesuaikan profil Anda, serta ekspor atau impor cadangan JSON agar data tetap aman.',
    tip: 'Anda dapat memutar ulang panduan interaktif ini kapan saja dari menu Pengaturan.',
  },
];

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface TourPopoverLayout {
  mode: 'floating' | 'docked-bottom';
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  placement: 'bottom' | 'top' | 'center';
}

export function computeTourPopoverLayout(
  targetRect: RectBox | null,
  viewport: { width: number; height: number }
): TourPopoverLayout {
  const isCompact = viewport.width < 640;
  const margin = isCompact ? 12 : 20;
  const cardWidth = Math.min(400, viewport.width - margin * 2);

  if (isCompact) {
    // On mobile, anchor cleanly to top or bottom opposite the highlighted target so buttons never clip
    const targetCenterY = targetRect ? targetRect.top + targetRect.height / 2 : viewport.height * 0.3;
    const placeTop = targetRect !== null && targetCenterY > viewport.height * 0.52;
    return placeTop
      ? {
          mode: 'docked-bottom',
          top: margin + 56,
          left: Math.round((viewport.width - cardWidth) / 2),
          width: cardWidth,
          placement: 'top',
        }
      : {
          mode: 'docked-bottom',
          bottom: margin,
          left: Math.round((viewport.width - cardWidth) / 2),
          width: cardWidth,
          placement: 'bottom',
        };
  }

  if (!targetRect) {
    return {
      mode: 'floating',
      top: Math.round(Math.max(margin, (viewport.height - 270) / 2)),
      left: Math.round((viewport.width - cardWidth) / 2),
      width: cardWidth,
      placement: 'center',
    };
  }

  const estimatedCardHeight = 270;
  const gap = 18;
  const spaceBelow = viewport.height - (targetRect.top + targetRect.height) - margin;
  const spaceAbove = targetRect.top - margin;

  let placement: 'bottom' | 'top' = 'bottom';
  let top = targetRect.top + targetRect.height + gap;

  if (spaceBelow < estimatedCardHeight && spaceAbove >= estimatedCardHeight) {
    placement = 'top';
    top = targetRect.top - estimatedCardHeight - gap;
  } else if (spaceBelow < estimatedCardHeight && spaceAbove < estimatedCardHeight) {
    placement = spaceBelow >= spaceAbove ? 'bottom' : 'top';
    top = Math.max(margin, Math.min(viewport.height - estimatedCardHeight - margin, targetRect.top + gap));
  }

  const desiredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
  const left = Math.round(Math.max(margin, Math.min(viewport.width - cardWidth - margin, desiredLeft)));

  return {
    mode: 'floating',
    top: Math.round(Math.max(margin, Math.min(viewport.height - estimatedCardHeight - margin, top))),
    left,
    width: cardWidth,
    placement,
  };
}
