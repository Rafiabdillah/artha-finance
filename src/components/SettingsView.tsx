import React from 'react';
import {
  Aperture,
  Camera,
  Check,
  Compass,
  Download,
  FilePlus2,
  MonitorSmartphone,
  Moon,
  MoonStar,
  Pencil,
  Plus,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AmbientPalette,
  AppNavTab,
  CategorizationRule,
  Category,
  CategoryGroup,
  CurrencyCode,
  DisplayStyle,
  FinanceSettings,
  FinanceState,
  PayCycleConfig,
  ThemeMode,
} from '../types/finance';
import { DEFAULT_EXCHANGE_RATES, formatCurrency, normalizePayCycle, validateImportState } from '../utils/finance';
import { compressAvatarImage } from '../utils/image';
import { useHaptic } from '../hooks/useHaptic';
import { triggerHaptic } from '../utils/haptics';
import { PWAInstallButton } from './PWAInstallButton';
import { PayCycleFields } from './PayCycleFields';

interface SettingsViewProps {
  state: FinanceState;
  onUpdateSettings: (patch: Partial<FinanceSettings>) => void;
  onAddCategory: (cat: Omit<Category, 'id'>) => void;
  onUpdateCategory: (catId: string, patch: Partial<Pick<Category, 'name' | 'group' | 'color'>>) => string | null;
  onDeleteCategory: (catId: string) => string | null;
  onAddRule: (rule: Omit<CategorizationRule, 'id'>) => void;
  onUpdateRule: (ruleId: string, patch: Partial<Pick<CategorizationRule, 'keyword' | 'categoryId' | 'type'>>) => string | null;
  onDeleteRule: (ruleId: string) => void;
  onImportState: (nextState: FinanceState) => void;
  onStartEmpty: () => void;
  onResetDemo: () => void;
  onReplayTour?: () => void;
  onReopenOnboarding?: () => void;
}

const CATEGORY_SWATCHES = ['#059669', '#0284C7', '#4F46E5', '#D97706', '#7C3AED', '#DC2626', '#0D9488'];
const AVATAR_COLORS = ['#059669', '#0284C7', '#4F46E5', '#D97706', '#E11D48', '#0D9488'];

export function SettingsView({
  state,
  onUpdateSettings,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddRule,
  onUpdateRule,
  onDeleteRule,
  onImportState,
  onStartEmpty,
  onResetDemo,
  onReplayTour,
  onReopenOnboarding,
}: SettingsViewProps) {
  const { trigger } = useHaptic();
  const { settings } = state;
  const rates = settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const budgetWarnPct = settings.budgetAlertThresholdPct ?? 80;
  const savingsTargetPct = settings.savingsTargetPct ?? 20;

  // Add Category state
  const [catName, setCatName] = React.useState('');
  const [catType, setCatType] = React.useState<'expense' | 'income'>('expense');
  const [catGroup, setCatGroup] = React.useState<'needs' | 'wants' | 'savings'>('needs');
  const [catColor, setCatColor] = React.useState('#007AFF');

  // Inline Edit Category state
  const [editingCatId, setEditingCatId] = React.useState<string | null>(null);
  const [editCatName, setEditCatName] = React.useState('');
  const [editCatGroup, setEditCatGroup] = React.useState<CategoryGroup>('needs');
  const [editCatColor, setEditCatColor] = React.useState('#059669');

  // Add Rule state
  const [ruleKeywords, setRuleKeywords] = React.useState('');
  const [ruleType, setRuleType] = React.useState<'expense' | 'income'>('expense');
  const [ruleCategoryId, setRuleCategoryId] = React.useState(
    state.categories.find((c) => c.type === 'expense')?.id ?? ''
  );

  // Inline Edit Rule state
  const [editingRuleId, setEditingRuleId] = React.useState<string | null>(null);
  const [editRuleKeywords, setEditRuleKeywords] = React.useState('');
  const [editRuleType, setEditRuleType] = React.useState<'expense' | 'income'>('expense');
  const [editRuleCategoryId, setEditRuleCategoryId] = React.useState('');

  // Two-step inline confirmation for destructive actions (no window.confirm)
  const [confirmAction, setConfirmAction] = React.useState<'empty' | 'demo' | 'import' | null>(null);
  const [pendingImport, setPendingImport] = React.useState<FinanceState | null>(null);

  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [avatarImgError, setAvatarImgError] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const avatarSrc = settings.userAvatar?.startsWith('/images/')
    ? `${import.meta.env.BASE_URL}${settings.userAvatar.slice(1)}`
    : settings.userAvatar;

  React.useEffect(() => {
    setAvatarImgError(false);
  }, [settings.userAvatar]);

  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const estimatedSizeKb = Math.max(1, Math.round((JSON.stringify(state).length / 1024) * 10) / 10);

  const initials = (settings.userName || 'A')
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressAvatarImage(file);
      onUpdateSettings({ userAvatar: compressed });
      trigger('success');
      notifyOk('Foto profil berhasil diperbarui.');
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : 'Gagal memuat gambar foto profil.');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = settings.userName.trim() || 'Pengguna Artha';
    onUpdateSettings({
      userName: cleanedName,
      userTitle: (settings.userTitle ?? '').trim(),
      userEmail: (settings.userEmail ?? '').trim(),
      userPhone: (settings.userPhone ?? '').trim(),
      userBio: (settings.userBio ?? '').trim(),
    });
    trigger('success');
    notifyOk('Profil pengguna berhasil disimpan.');
  };

  const notifyOk = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
  };

  const notifyErr = (msg: string) => {
    setStatusMessage(null);
    setErrorMessage(msg);
  };

  const handleAddCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    onAddCategory({
      name: catName.trim(),
      type: catType,
      group: catType === 'income' ? 'income' : catGroup,
      color: catColor,
    });
    setCatName('');
    notifyOk('Kategori baru berhasil ditambahkan.');
  };

  const handleSaveEditCat = (e: React.FormEvent, catId: string) => {
    e.preventDefault();
    const err = onUpdateCategory(catId, {
      name: editCatName,
      group: editCatGroup,
      color: editCatColor,
    });
    if (err) {
      notifyErr(err);
    } else {
      setEditingCatId(null);
      notifyOk('Kategori berhasil diperbarui.');
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleKeywords.trim() || !ruleCategoryId) return;
    onAddRule({
      keyword: ruleKeywords.trim().toLowerCase(),
      categoryId: ruleCategoryId,
      type: ruleType,
    });
    setRuleKeywords('');
    notifyOk('Aturan kategorisasi otomatis berhasil ditambahkan.');
  };

  const handleSaveEditRule = (e: React.FormEvent, ruleId: string) => {
    e.preventDefault();
    const err = onUpdateRule(ruleId, {
      keyword: editRuleKeywords,
      type: editRuleType,
      categoryId: editRuleCategoryId,
    });
    if (err) {
      notifyErr(err);
    } else {
      setEditingRuleId(null);
      notifyOk('Aturan kategorisasi berhasil diperbarui.');
    }
  };

  const handleExportJSON = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `artha-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notifyOk('File cadangan JSON berhasil diunduh.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!validateImportState(parsed)) {
          notifyErr('Format file backup tidak valid.');
          return;
        }
        setPendingImport(parsed);
        setConfirmAction('import');
        setStatusMessage(null);
        setErrorMessage(null);
      } catch {
        notifyErr('Gagal membaca file JSON backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {statusMessage && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-500/10 px-5 py-3 text-xs font-semibold text-emerald-700 dark:bg-[#30D158]/15 dark:text-[#30D158]"
        >
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-red-500/10 px-5 py-3 text-xs font-semibold text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
        >
          {errorMessage}
        </div>
      )}

      {/* Profile Studio — Complete Personal & Financial Identity */}
      <section className="ios-card overflow-hidden">
        <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Profil Pengguna
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Lengkapi identitas akun lokal, foto profil, kontak, dan target finansial pribadi Anda.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-6">
          {/* Apple ID style profile header */}
          <div className="flex flex-col gap-5 rounded-2xl bg-black/[0.025] p-4 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                {settings.userAvatar && !avatarImgError ? (
                  <img
                    src={avatarSrc}
                    alt={settings.userName || 'Foto Profil'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarImgError(true)}
                    className="h-[68px] w-[68px] rounded-full border-2 border-white object-cover shadow-sm dark:border-white/20"
                  />
                ) : (
                  <div
                    className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-white text-xl font-bold text-white shadow-sm dark:border-white/20"
                    style={{ backgroundColor: settings.userAvatarColor ?? '#059669' }}
                  >
                    {initials}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    trigger('light');
                    avatarInputRef.current?.click();
                  }}
                  aria-label="Unggah foto profil"
                  title="Unggah foto profil"
                  className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-emerald-600 text-white shadow-sm transition-transform hover:scale-105 dark:border-[#1C1C1E] dark:bg-[#30D158] dark:text-black"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                  aria-label="Pilih file gambar foto profil"
                />
              </div>

              <div className="min-w-0">
                <h3 className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                  {settings.userName || 'Pengguna Artha'}
                </h3>
                <p className="truncate text-xs font-medium text-slate-600 dark:text-zinc-300">
                  {settings.userTitle?.trim() || 'Perencana Keuangan Pribadi'}
                  {settings.userEmail?.trim() ? ` · ${settings.userEmail}` : ''}
                </p>
                {settings.userBio?.trim() && (
                  <p className="mt-1 line-clamp-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
                    “{settings.userBio}”
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 rounded-full bg-black/[0.04] px-2.5 py-1.5 dark:bg-white/[0.06]">
                {AVATAR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      onUpdateSettings({ userAvatarColor: hex, userAvatar: '' });
                    }}
                    aria-label={`Pilih warna avatar inisial ${hex}`}
                    title="Gunakan avatar inisial"
                    className={`h-4 w-4 rounded-full transition-transform ${
                      !settings.userAvatar && (settings.userAvatarColor ?? '#059669') === hex
                        ? 'scale-125 ring-2 ring-slate-900 ring-offset-1 dark:ring-white'
                        : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              {settings.userAvatar && (
                <button
                  type="button"
                  onClick={() => {
                    trigger('light');
                    onUpdateSettings({ userAvatar: '' });
                    notifyOk('Avatar diubah kembali ke monogram inisial.');
                  }}
                  className="rounded-full bg-black/[0.05] px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200"
                >
                  Pakai Inisial
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Nama Lengkap
              </label>
              <input
                id="pref-name"
                type="text"
                required
                value={settings.userName}
                onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                placeholder="Nadia Kusuma"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pref-title" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Profesi / Peran
              </label>
              <input
                id="pref-title"
                type="text"
                value={settings.userTitle ?? ''}
                onChange={(e) => onUpdateSettings({ userTitle: e.target.value })}
                placeholder="misal: Product Designer, Wirausaha"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pref-email" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Email Profil
              </label>
              <input
                id="pref-email"
                type="email"
                value={settings.userEmail ?? ''}
                onChange={(e) => onUpdateSettings({ userEmail: e.target.value })}
                placeholder="nama@email.com"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pref-phone" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Nomor Telepon / WhatsApp
              </label>
              <input
                id="pref-phone"
                type="tel"
                value={settings.userPhone ?? ''}
                onChange={(e) => onUpdateSettings({ userPhone: e.target.value })}
                placeholder="+62 812-xxxx-xxxx"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="pref-income-target" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Target Pemasukan Bulanan (IDR)
              </label>
              <input
                id="pref-income-target"
                type="number"
                min="0"
                step="100000"
                value={settings.monthlyIncomeTarget ?? 0}
                onChange={(e) =>
                  onUpdateSettings({
                    monthlyIncomeTarget: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  })
                }
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                Referensi: {formatCurrency(settings.monthlyIncomeTarget ?? 0, settings.currency, settings.privacyMode, false, rates)}
              </p>
            </div>

            <div>
              <label htmlFor="pref-emergency-months" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Target Dana Darurat (Bulan)
              </label>
              <select
                id="pref-emergency-months"
                value={settings.emergencyFundMonths ?? 6}
                onChange={(e) =>
                  onUpdateSettings({ emergencyFundMonths: Number(e.target.value) || 6 })
                }
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              >
                {[3, 6, 9, 12, 18, 24].map((m) => (
                  <option key={m} value={m}>
                    {m} bulan pengeluaran
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pref-bio" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Fokus / Motto Finansial
              </label>
              <input
                id="pref-bio"
                type="text"
                value={settings.userBio ?? ''}
                onChange={(e) => onUpdateSettings({ userBio: e.target.value })}
                placeholder="misal: Bebas utang konsumtif & dana darurat 12 bulan"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
            <span className="text-[11px] text-slate-500 dark:text-zinc-400">
              Profil tersimpan lokal di browser Anda dan ikut dicadangkan dalam ekspor JSON.
            </span>
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Simpan Profil</span>
            </button>
          </div>
        </form>
      </section>

      {/* Appearance Studio: iPhone Style, Theme & Ambient Lighting */}
      <section data-tour="settings-appearance" className="ios-card overflow-hidden">
        <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Tampilan, Gaya iPhone & Ambient Cahaya
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Sesuaikan gaya antarmuka ala iOS dengan Dynamic Island serta pencahayaan ambient kaca buram.
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* 1. Display Style */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Gaya Tampilan Antarmuka
            </span>
            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                {
                  id: 'classic' as DisplayStyle,
                  title: 'Standar Klasik',
                  desc: 'Bilah samping menempel rapi, header ringkas, dan sudut kartu inset standar.',
                  icon: MonitorSmartphone,
                },
                {
                  id: 'iphone' as DisplayStyle,
                  title: 'iPhone (Dynamic Island)',
                  desc: 'Dynamic Island interaktif, bilah kaca mengambang, sudut squircle iOS, dan dock tab ponsel.',
                  icon: Smartphone,
                },
              ]).map((opt) => {
                const Icon = opt.icon;
                const active = (settings.displayStyle ?? 'iphone') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      onUpdateSettings({ displayStyle: opt.id });
                    }}
                    aria-pressed={active}
                    className={`flex items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? 'border-emerald-600 bg-emerald-600/8 dark:border-[#30D158] dark:bg-[#30D158]/12'
                        : 'border-black/[0.07] bg-black/[0.02] hover:bg-black/[0.04] dark:border-white/[0.09] dark:bg-white/[0.03] dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        active
                          ? 'bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black'
                          : 'bg-black/[0.06] text-slate-600 dark:bg-white/[0.1] dark:text-zinc-300'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900 dark:text-white">
                        {opt.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                        {opt.desc}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Theme & Ambient Light Mode */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Tema Warna & Pencahayaan
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([
                {
                  id: 'light' as ThemeMode,
                  label: 'Terang',
                  sub: 'iOS Bersih',
                  icon: Sun,
                  previewStyle: { background: '#F2F2F7' },
                  cardClass: 'bg-white border-black/10',
                },
                {
                  id: 'ambient-light' as ThemeMode,
                  label: 'Ambient Cahaya',
                  sub: 'Kaca Buram Cerah',
                  icon: Aperture,
                  previewStyle: {
                    background:
                      'radial-gradient(circle at 20% 20%, rgba(16,185,129,0.45), transparent 60%), radial-gradient(circle at 85% 75%, rgba(14,165,233,0.40), transparent 60%), #EDF1F7',
                  },
                  cardClass: 'bg-white/75 border-white/80 backdrop-blur-sm',
                },
                {
                  id: 'dark' as ThemeMode,
                  label: 'Gelap',
                  sub: 'OLED Pekat',
                  icon: Moon,
                  previewStyle: { background: '#000000' },
                  cardClass: 'bg-[#1C1C1E] border-white/15',
                },
                {
                  id: 'ambient-dark' as ThemeMode,
                  label: 'Ambient Malam',
                  sub: 'Aurora Gelap',
                  icon: MoonStar,
                  previewStyle: {
                    background:
                      'radial-gradient(circle at 20% 20%, rgba(16,185,129,0.52), transparent 60%), radial-gradient(circle at 85% 75%, rgba(99,102,241,0.48), transparent 60%), #05070E',
                  },
                  cardClass: 'bg-[#161922]/80 border-white/20 backdrop-blur-sm',
                },
              ]).map((t) => {
                const Icon = t.icon;
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      onUpdateSettings({ theme: t.id });
                    }}
                    aria-pressed={active}
                    className={`rounded-2xl border p-2.5 text-left transition-all ${
                      active
                        ? 'border-emerald-600 ring-2 ring-emerald-600/20 dark:border-[#30D158] dark:ring-[#30D158]/25'
                        : 'border-black/[0.07] hover:border-black/[0.16] dark:border-white/[0.09] dark:hover:border-white/[0.2]'
                    }`}
                  >
                    <div
                      className="mb-2 flex h-12 w-full items-center justify-center rounded-xl border border-black/[0.05] dark:border-white/[0.08]"
                      style={t.previewStyle}
                    >
                      <div className={`flex h-6 w-12 items-center justify-center rounded-lg border ${t.cardClass}`}>
                        <Icon className="h-3.5 w-3.5 text-emerald-600 dark:text-[#30D158]" />
                      </div>
                    </div>
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      {t.label}
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-zinc-400">
                      {t.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Ambient Light Palette */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
            <div>
              <span className="block text-sm font-medium text-slate-900 dark:text-white">
                Nuansa Cahaya Ambient
              </span>
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Pilih spektrum pendaran cahaya lembut di balik kartu kaca buram
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {([
                {
                  id: 'emerald' as AmbientPalette,
                  label: 'Aurora Zamrud',
                  swatch: 'linear-gradient(135deg, #10B981, #0EA5E9)',
                },
                {
                  id: 'sunset' as AmbientPalette,
                  label: 'Senja Hangat',
                  swatch: 'linear-gradient(135deg, #F59E0B, #FB7185)',
                },
                {
                  id: 'ocean' as AmbientPalette,
                  label: 'Samudra Safir',
                  swatch: 'linear-gradient(135deg, #3B82F6, #6366F1)',
                },
              ]).map((pal) => {
                const active = (settings.ambientPalette ?? 'emerald') === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => {
                      trigger('selection');
                      const nextTheme: ThemeMode =
                        settings.theme === 'dark'
                          ? 'ambient-dark'
                          : settings.theme === 'light'
                          ? 'ambient-light'
                          : settings.theme;
                      onUpdateSettings({ ambientPalette: pal.id, theme: nextTheme });
                    }}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:border-[#30D158] dark:bg-[#30D158]/15 dark:text-[#30D158]'
                        : 'border-black/[0.08] bg-black/[0.02] text-slate-700 hover:bg-black/[0.05] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-300'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      style={{ background: pal.swatch }}
                      aria-hidden="true"
                    />
                    <span>{pal.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Profile, Payday Cycle, Thresholds & Currency Rates — iOS Grouped Preferences */}
      <section className="ios-card overflow-hidden">
        <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Preferensi Sistem, Siklus Gajian & Target Finansial
          </h2>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-default-tab" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Halaman Awal Saat Dibuka
              </label>
              <select
                id="pref-default-tab"
                value={settings.defaultTab ?? 'overview'}
                onChange={(e) => {
                  trigger('selection');
                  onUpdateSettings({ defaultTab: e.target.value as AppNavTab });
                }}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="overview">Ringkasan Keuangan</option>
                <option value="transactions">Buku Besar Transaksi</option>
                <option value="budgets">Anggaran Bulanan</option>
                <option value="accounts">Dompet & Aset</option>
                <option value="goals">Target & Tagihan</option>
                <option value="calendar">Kalender Arus Kas</option>
                <option value="analytics">Laporan & Analitik</option>
                <option value="calculators">Kalkulator Keuangan</option>
              </select>
            </div>

            <div>
              <label htmlFor="pref-currency" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Mata Uang Tampilan Utama
              </label>
              <select
                id="pref-currency"
                value={settings.currency}
                onChange={(e) => onUpdateSettings({ currency: e.target.value as CurrencyCode })}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="IDR">IDR — Rupiah Indonesia (Rp)</option>
                <option value="USD">USD — Dolar Amerika ($)</option>
                <option value="SGD">SGD — Dolar Singapura (S$)</option>
              </select>
            </div>

            <PayCycleFields
              value={normalizePayCycle(settings.payCycle ?? settings.cycleStartDay)}
              onChange={(payCycle: PayCycleConfig) =>
                onUpdateSettings({
                  payCycle,
                  cycleStartDay: payCycle.frequency === 'monthly' ? payCycle.dayOfMonth : 1,
                })
              }
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rate-usd" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Kurs 1 USD (IDR)
                </label>
                <input
                  id="rate-usd"
                  type="number"
                  min="1"
                  value={rates.USD}
                  onChange={(e) =>
                    onUpdateSettings({
                      exchangeRates: { ...rates, USD: Math.max(1, Number(e.target.value) || 15850) },
                    })
                  }
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="rate-sgd" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Kurs 1 SGD (IDR)
                </label>
                <input
                  id="rate-sgd"
                  type="number"
                  min="1"
                  value={rates.SGD}
                  onChange={(e) =>
                    onUpdateSettings({
                      exchangeRates: { ...rates, SGD: Math.max(1, Number(e.target.value) || 11850) },
                    })
                  }
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pref-budget-warn" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Ambang Peringatan Anggaran (%)
              </label>
              <input
                id="pref-budget-warn"
                type="number"
                min="50"
                max="99"
                value={budgetWarnPct}
                onChange={(e) =>
                  onUpdateSettings({
                    budgetAlertThresholdPct: Math.max(50, Math.min(99, Math.round(Number(e.target.value) || 80))),
                  })
                }
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                Menandai kategori berstatus mendekati batas saat pemakaian mencapai {budgetWarnPct}%.
              </p>
            </div>

            <div>
              <label htmlFor="pref-savings-target" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Target Rasio Tabungan Ideal (%)
              </label>
              <input
                id="pref-savings-target"
                type="number"
                min="5"
                max="80"
                value={savingsTargetPct}
                onChange={(e) =>
                  onUpdateSettings({
                    savingsTargetPct: Math.max(5, Math.min(80, Math.round(Number(e.target.value) || 20))),
                  })
                }
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                Patokan evaluasi surplus pada Ringkasan & Laporan Analitik.
              </p>
            </div>
          </div>

          <div className="divide-y divide-black/[0.06] border-t border-black/[0.06] pt-2 dark:divide-white/[0.08] dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <span id="privacy-switch-label" className="block text-sm font-medium text-slate-900 dark:text-white">
                  Mode Privasi Saldo
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Sembunyikan semua angka nominal saldo di seluruh layar
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.privacyMode}
                aria-labelledby="privacy-switch-label"
                onClick={() => {
                  trigger('selection');
                  onUpdateSettings({ privacyMode: !settings.privacyMode });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  settings.privacyMode
                    ? 'bg-emerald-600 dark:bg-[#30D158]'
                    : 'bg-black/[0.14] dark:bg-white/[0.18]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    settings.privacyMode ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <span id="haptics-switch-label" className="block text-sm font-medium text-slate-900 dark:text-white">
                  Umpan Balik Haptik (Getaran Sentuh)
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Berikan getaran halus ala iOS saat menekan tombol utama, tab, atau menyimpan anggaran
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.hapticsEnabled ?? true}
                aria-labelledby="haptics-switch-label"
                onClick={() => {
                  const nextVal = !(settings.hapticsEnabled ?? true);
                  onUpdateSettings({ hapticsEnabled: nextVal });
                  if (nextVal) {
                    triggerHaptic('selection', { enabled: true });
                  }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  (settings.hapticsEnabled ?? true)
                    ? 'bg-emerald-600 dark:bg-[#30D158]'
                    : 'bg-black/[0.14] dark:bg-white/[0.18]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    (settings.hapticsEnabled ?? true) ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <span id="autopay-switch-label" className="block text-sm font-medium text-slate-900 dark:text-white">
                  Otomatisasi Tagihan Auto-Pay
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Catat otomatis tagihan rutin bertanda Auto-Pay saat jatuh tempo di siklus berjalan
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoProcessRecurringBills ?? false}
                aria-labelledby="autopay-switch-label"
                onClick={() => {
                  const nextAuto = !(settings.autoProcessRecurringBills ?? false);
                  trigger('selection');
                  onUpdateSettings({ autoProcessRecurringBills: nextAuto });
                  notifyOk(
                    nextAuto
                      ? 'Otomatisasi tagihan Auto-Pay diaktifkan.'
                      : 'Otomatisasi tagihan Auto-Pay dinonaktifkan.'
                  );
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  (settings.autoProcessRecurringBills ?? false)
                    ? 'bg-emerald-600 dark:bg-[#30D158]'
                    : 'bg-black/[0.14] dark:bg-white/[0.18]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                    (settings.autoProcessRecurringBills ?? false) ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Auto-Categorization Rules */}
      <section className="ios-card overflow-hidden">
        <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Aturan Kategorisasi Otomatis (Transaksi & Impor CSV)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Cocokkan kata kunci pada keterangan mutasi untuk menetapkan kategori secara otomatis.
          </p>
        </div>

        <form onSubmit={handleAddRule} className="grid grid-cols-1 gap-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-4">
          <input
            type="text"
            required
            aria-label="Kata kunci mutasi"
            placeholder="Kata kunci (pisahkan koma)"
            value={ruleKeywords}
            onChange={(e) => setRuleKeywords(e.target.value)}
            className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          />
          <select
            aria-label="Tipe aturan"
            value={ruleType}
            onChange={(e) => {
              const nextType = e.target.value as 'expense' | 'income';
              setRuleType(nextType);
              setRuleCategoryId(state.categories.find((c) => c.type === nextType)?.id ?? '');
            }}
            className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          <select
            aria-label="Kategori tujuan aturan"
            value={ruleCategoryId}
            onChange={(e) => setRuleCategoryId(e.target.value)}
            className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          >
            {state.categories
              .filter((c) => c.type === ruleType)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Aturan</span>
          </button>
        </form>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {(state.rules ?? []).map((r) => {
            const isEditing = editingRuleId === r.id;
            return (
              <div key={r.id} className="px-6 py-3 text-xs hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                {isEditing ? (
                  <form onSubmit={(e) => handleSaveEditRule(e, r.id)} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                    <input
                      type="text"
                      required
                      aria-label={`Ubah kata kunci ${r.keyword}`}
                      value={editRuleKeywords}
                      onChange={(e) => setEditRuleKeywords(e.target.value)}
                      className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <select
                      aria-label="Ubah tipe aturan"
                      value={editRuleType}
                      onChange={(e) => {
                        const nt = e.target.value as 'expense' | 'income';
                        setEditRuleType(nt);
                        setEditRuleCategoryId(state.categories.find((c) => c.type === nt)?.id ?? '');
                      }}
                      className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="expense">Pengeluaran</option>
                      <option value="income">Pemasukan</option>
                    </select>
                    <select
                      aria-label="Ubah kategori tujuan aturan"
                      value={editRuleCategoryId}
                      onChange={(e) => setEditRuleCategoryId(e.target.value)}
                      className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      {state.categories
                        .filter((c) => c.type === editRuleType)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="submit"
                        aria-label="Simpan aturan"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRuleId(null)}
                        aria-label="Batal ubah aturan"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 dark:bg-white/[0.08] dark:text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                        {r.keyword}
                      </span>
                      <span className="text-slate-500 dark:text-zinc-400">
                        {' '}
                        -&gt; {catMap.get(r.categoryId)?.name ?? 'Kategori'} ({r.type === 'income' ? 'Masuk' : 'Keluar'})
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRuleId(r.id);
                          setEditRuleKeywords(r.keyword);
                          setEditRuleType(r.type);
                          setEditRuleCategoryId(r.categoryId);
                        }}
                        aria-label={`Ubah aturan ${r.keyword}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRule(r.id);
                          notifyOk('Aturan berhasil dihapus.');
                        }}
                        aria-label={`Hapus aturan ${r.keyword}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Categories Management */}
      <section className="ios-card overflow-hidden">
        <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Kelola Kategori Transaksi
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Ubah nama, warna, dan kelompok alokasi 50/30/20 setiap kategori. Penghapusan kategori otomatis memindahkan riwayat transaksi ke kategori cadangan.
          </p>
        </div>
        <form onSubmit={handleAddCat} className="grid grid-cols-1 gap-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-5">
          <input
            type="text"
            required
            aria-label="Nama kategori baru"
            placeholder="Nama Kategori Baru"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          />
          <select
            aria-label="Tipe kategori"
            value={catType}
            onChange={(e) => setCatType(e.target.value as 'expense' | 'income')}
            className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          {catType === 'expense' ? (
            <select
              aria-label="Kelompok anggaran 50/30/20"
              value={catGroup}
              onChange={(e) => setCatGroup(e.target.value as 'needs' | 'wants' | 'savings')}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="needs">Kebutuhan (50%)</option>
              <option value="wants">Keinginan (30%)</option>
              <option value="savings">Tabungan (20%)</option>
            </select>
          ) : (
            <div className="flex items-center px-3 text-xs text-slate-500 dark:text-zinc-400">
              Pemasukan
            </div>
          )}
          <div className="flex items-center gap-1.5 px-1">
            {CATEGORY_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setCatColor(hex)}
                aria-label={`Pilih warna ${hex}`}
                className={`h-5 w-5 rounded-full transition-transform ${
                  catColor === hex ? 'scale-115 ring-2 ring-slate-900 ring-offset-1 dark:ring-white' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Kategori</span>
          </button>
        </form>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {state.categories.map((cat) => {
            const isEditing = editingCatId === cat.id;
            return (
              <div key={cat.id} className="px-6 py-3 text-sm hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                {isEditing ? (
                  <form onSubmit={(e) => handleSaveEditCat(e, cat.id)} className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      required
                      aria-label={`Ubah nama kategori ${cat.name}`}
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      className="ios-input min-w-[160px] flex-1 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    {cat.type === 'expense' && (
                      <select
                        aria-label={`Ubah kelompok ${cat.name}`}
                        value={editCatGroup}
                        onChange={(e) => setEditCatGroup(e.target.value as CategoryGroup)}
                        className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="needs">Kebutuhan (50%)</option>
                        <option value="wants">Keinginan (30%)</option>
                        <option value="savings">Tabungan (20%)</option>
                      </select>
                    )}
                    <div className="flex items-center gap-1">
                      {CATEGORY_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setEditCatColor(hex)}
                          aria-label={`Pilih warna ${hex}`}
                          className={`h-4 w-4 rounded-full ${
                            editCatColor === hex ? 'ring-2 ring-slate-900 dark:ring-white' : ''
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="submit"
                        aria-label={`Simpan kategori ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        aria-label={`Batal ubah kategori ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 dark:bg-white/[0.08] dark:text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-900 dark:text-white">{cat.name}</span>
                      <span className="text-xs text-slate-500 dark:text-zinc-400">
                        · {cat.type === 'income' ? 'Pemasukan' : cat.group === 'needs' ? 'Kebutuhan' : cat.group === 'wants' ? 'Keinginan' : 'Tabungan'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatName(cat.name);
                          setEditCatGroup(cat.group);
                          setEditCatColor(cat.color);
                        }}
                        aria-label={`Ubah kategori ${cat.name}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {cat.id !== 'cat_transfer' && (
                        <button
                          type="button"
                          onClick={() => {
                            const err = onDeleteCategory(cat.id);
                            if (err) notifyErr(err);
                            else notifyOk(`Kategori ${cat.name} dihapus.`);
                          }}
                          aria-label={`Hapus kategori ${cat.name}`}
                          className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Backup, PWA Installation & Workspace Initialization */}
      <section className="ios-card p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Instalasi Aplikasi, Cadangan & Data Lokal
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Pasang Artha ke layar utama HP/desktop untuk akses offline, dan gunakan Ekspor/Impor JSON untuk mencadangkan data antar perangkat.
          </p>
        </div>

        <PWAInstallButton variant="card" />

        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-black/[0.03] p-4 text-xs dark:bg-white/[0.04] sm:grid-cols-5">
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Rekening</span>
            <p className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">{state.accounts.length}</p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Transaksi</span>
            <p className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">{state.transactions.length}</p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Anggaran</span>
            <p className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">{state.budgets.length}</p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Target & Tagihan</span>
            <p className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">
              {state.goals.length + state.bills.length}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Ukuran Lokal</span>
            <p className="mt-0.5 font-mono-num font-bold text-slate-900 dark:text-white">{estimatedSizeKb} KB</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Backup JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Pilih file backup JSON"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            <span>Impor Backup JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction(confirmAction === 'empty' ? null : 'empty')}
            className="inline-flex items-center gap-2 rounded-full bg-amber-500/12 px-4 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-500/20 dark:bg-[#FF9F0A]/15 dark:text-[#FF9F0A] transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Mulai Buku Baru (Kosong)</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmAction(confirmAction === 'demo' ? null : 'demo')}
            className="inline-flex items-center gap-2 rounded-full bg-red-500/10 px-4 py-2 text-xs font-semibold text-[#FF3B30] hover:bg-red-500/18 dark:bg-[#FF453A]/15 dark:text-[#FF453A] dark:hover:bg-[#FF453A]/25 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Muat Ulang Data Contoh</span>
          </button>

          {onReplayTour && (
            <button
              type="button"
              onClick={() => {
                trigger('medium');
                onReplayTour();
              }}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600/12 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-600/20 dark:bg-[#30D158]/16 dark:text-[#30D158] transition-colors whitespace-nowrap"
            >
              <Compass className="h-4 w-4" />
              <span>Putar Ulang Panduan Interaktif</span>
            </button>
          )}

          {onReopenOnboarding && (
            <button
              type="button"
              onClick={() => {
                trigger('light');
                onReopenOnboarding();
              }}
              className="inline-flex items-center gap-2 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap"
            >
              <UserCheck className="h-4 w-4" />
              <span>Buka Wizard Profil Awal</span>
            </button>
          )}
        </div>

        {confirmAction && (
          <div
            role="alertdialog"
            aria-label="Konfirmasi tindakan data lokal"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs dark:border-[#FF9F0A]/30 dark:bg-[#FF9F0A]/10"
          >
            <span className="font-medium text-slate-800 dark:text-zinc-100">
              {confirmAction === 'empty'
                ? 'Kosongkan seluruh data contoh dan mulai pembukuan pribadi Anda dari awal?'
                : confirmAction === 'import'
                ? 'Ganti seluruh data saat ini dengan isi file backup? Ekspor cadangan terlebih dahulu jika diperlukan.'
                : 'Muat ulang seluruh buku ke data contoh awal?'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmAction(null);
                  setPendingImport(null);
                }}
                className="rounded-full bg-black/[0.06] px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-black/[0.1] dark:bg-white/[0.1] dark:text-zinc-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction === 'empty') {
                    onStartEmpty();
                    notifyOk('Buku keuangan baru (kosong) siap digunakan.');
                  } else if (confirmAction === 'import' && pendingImport) {
                    onImportState(pendingImport);
                    notifyOk('Data keuangan berhasil dipulihkan dari file backup.');
                  } else {
                    onResetDemo();
                    notifyOk('Data contoh awal berhasil dimuat ulang.');
                  }
                  setConfirmAction(null);
                  setPendingImport(null);
                }}
                className="rounded-full bg-[#FF3B30] px-4 py-1.5 font-semibold text-white hover:opacity-90 dark:bg-[#FF453A]"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
