import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  Aperture,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Compass,
  FilePlus2,
  Layers,
  Moon,
  MoonStar,
  Smartphone,
  Sun,
  Wallet,
} from 'lucide-react';
import type {
  AmbientPalette,
  CurrencyCode,
  DisplayStyle,
  FinanceSettings,
  PayCycleConfig,
  ThemeMode,
} from '../types/finance';
import { formatCurrency, normalizePayCycle } from '../utils/finance';
import { compressAvatarImage } from '../utils/image';
import {
  AVATAR_COLOR_OPTIONS,
  getUserInitials,
  ROLE_SUGGESTIONS,
  validateOnboardingProfile,
  type OnboardingProfileInput,
} from '../utils/onboarding';
import { useHaptic } from '../hooks/useHaptic';
import { AmbientBackdrop } from './AmbientBackdrop';
import { ArthaLogo } from './ArthaLogo';
import { PayCycleFields } from './PayCycleFields';

interface ProfileOnboardingProps {
  initialSettings: FinanceSettings;
  onLiveAppearanceChange: (patch: Partial<FinanceSettings>) => void;
  onComplete: (input: OnboardingProfileInput, startMode: 'empty' | 'demo') => void;
  onSkip: () => void;
  profileOnly?: boolean;
}

const STEP_LABELS = [
  { num: 1, title: 'Identitas Profil' },
  { num: 2, title: 'Preferensi & Tema' },
  { num: 3, title: 'Mulai Pembukuan' },
] as const;

const CARD_PALETTE_GRADIENTS: Record<AmbientPalette, string> = {
  emerald: 'from-emerald-600 via-teal-700 to-slate-900',
  sunset: 'from-amber-500 via-rose-600 to-slate-900',
  ocean: 'from-sky-600 via-indigo-700 to-slate-950',
};

export function ProfileOnboarding({
  initialSettings,
  onLiveAppearanceChange,
  onComplete,
  onSkip,
  profileOnly = false,
}: ProfileOnboardingProps) {
  const { trigger } = useHaptic();
  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [direction, setDirection] = React.useState<1 | -1>(1);
  const [error, setError] = React.useState<string | null>(null);
  const [avatarImgError, setAvatarImgError] = React.useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);

  const [form, setForm] = React.useState<OnboardingProfileInput>({
    userName: initialSettings.isSampleData ? '' : initialSettings.userName || '',
    userTitle: initialSettings.isSampleData ? '' : initialSettings.userTitle || '',
    userEmail: initialSettings.isSampleData ? '' : initialSettings.userEmail || '',
    userBio: initialSettings.isSampleData ? '' : initialSettings.userBio || '',
    userAvatar: initialSettings.isSampleData ? '' : initialSettings.userAvatar || '',
    userAvatarColor: initialSettings.userAvatarColor || '#059669',
    currency: initialSettings.currency || 'IDR',
    payCycle: normalizePayCycle(initialSettings.payCycle ?? initialSettings.cycleStartDay),
    monthlyIncomeTarget: initialSettings.monthlyIncomeTarget || 10000000,
    savingsTargetPct: initialSettings.savingsTargetPct ?? 20,
    emergencyFundMonths: initialSettings.emergencyFundMonths ?? 6,
    theme: initialSettings.theme || 'ambient-light',
    displayStyle: initialSettings.displayStyle ?? 'iphone',
    ambientPalette: initialSettings.ambientPalette ?? 'emerald',
    initialBankBalance: 0,
    initialCashBalance: 0,
    startTourAfter: true,
  });
  const avatarSrc = form.userAvatar.startsWith('/images/')
    ? `${import.meta.env.BASE_URL}${form.userAvatar.slice(1)}`
    : form.userAvatar;

  const [startMode, setStartMode] = React.useState<'empty' | 'demo'>('empty');
  const visibleSteps = profileOnly ? STEP_LABELS.slice(0, 2) : STEP_LABELS;

  const isAmbient = form.theme === 'ambient-light' || form.theme === 'ambient-dark';
  const initials = getUserInitials(form.userName || 'Artha');

  const updateForm = <K extends keyof OnboardingProfileInput>(
    key: K,
    val: OnboardingProfileInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarImgError(false);
      updateForm('userAvatar', compressed);
      trigger('success');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat foto profil.');
    }
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      const err = validateOnboardingProfile({
        userName: form.userName,
        monthlyIncomeTarget: form.monthlyIncomeTarget,
      });
      if (err) {
        trigger('warning');
        setError(err);
        return;
      }
      trigger('selection');
      setDirection(1);
      setStep(2);
      return;
    }

    if (step === 2 && profileOnly) {
      trigger('success');
      onComplete(form, 'empty');
      return;
    }

    if (step === 2) {
      trigger('selection');
      setDirection(1);
      setStep(3);
      return;
    }

    trigger('success');
    onComplete(form, startMode);
  };

  const handleBack = () => {
    if (step === 1) return;
    setError(null);
    trigger('light');
    setDirection(-1);
    setStep((s) => (s === 3 ? 2 : 1));
  };

  const previewCurrencyFormat = (val: number) =>
    formatCurrency(val, form.currency, false, true);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`relative min-h-dvh overflow-x-hidden text-slate-900 dark:text-slate-100 ${
          isAmbient ? 'bg-transparent' : 'bg-[#F2F2F7] dark:bg-black'
        }`}
      >
        <AmbientBackdrop theme={form.theme} palette={form.ambientPalette} />

        {/* Subtle Top Header */}
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <ArthaLogo size={34} className="rounded-[9px] shadow-sm shadow-emerald-600/20" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Artha
            </span>
          </div>

          <div
            aria-label="Tahapan pengaturan profil"
            className="hidden items-center gap-3 text-xs sm:flex"
          >
            {visibleSteps.map((item, idx) => {
              const active = step === item.num;
              const done = step > item.num;
              return (
                <React.Fragment key={item.num}>
                  {idx > 0 && (
                    <span className="text-slate-300 dark:text-zinc-700" aria-hidden="true">
                      /
                    </span>
                  )}
                  <span
                    className={`font-medium whitespace-nowrap ${
                      active
                        ? 'font-bold text-emerald-700 dark:text-[#30D158]'
                        : done
                        ? 'text-slate-700 dark:text-zinc-300'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    0{item.num}. {item.title}
                  </span>
                </React.Fragment>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              trigger('light');
              onSkip();
            }}
            className="min-h-[40px] rounded-full px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white whitespace-nowrap shrink-0"
          >
            Lewati Pengaturan
          </button>
        </header>

        {/* Main 2-Column Interactive Setup Canvas */}
        <main className="relative z-10 mx-auto max-w-6xl px-4 pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Left Column: Live Interactive Artha Member Card */}
            <aside className="lg:col-span-5 lg:sticky lg:top-8 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-emerald-700 dark:text-[#30D158]">
                  Langkah {step} dari 3 · Pengaturan Awal
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  {step === 1
                    ? 'Siapkan Profil Finansial Anda'
                    : step === 2
                    ? 'Sesuaikan Ritme & Suasana'
                    : 'Pilih Cara Memulai Buku'}
                </h1>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                  {step === 1
                    ? 'Personalisasikan identitas akun lokal Anda. Semua data tetap tersimpan privat di perangkat ini.'
                    : step === 2
                    ? 'Atur siklus gajian, target tabungan, serta tema kaca buram Ambient Cahaya secara langsung.'
                    : 'Mulai dari buku kosong dengan saldo awal Anda, atau jelajahi fitur dengan data simulasi 6 bulan.'}
                </p>
              </div>

              {/* Live Digital Identity Card */}
              <motion.div
                layout
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className={`relative overflow-hidden rounded-[24px] bg-gradient-to-br ${CARD_PALETTE_GRADIENTS[form.ambientPalette]} p-5 text-white shadow-[0_20px_48px_rgba(15,23,42,0.22)] sm:p-6`}
              >
                {/* Soft Glass Light Reflection */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-16 h-52 w-52 rounded-full bg-white/15 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-12 h-48 w-48 rounded-full bg-emerald-300/15 blur-2xl"
                />

                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ArthaLogo size={26} className="rounded-[7px]" />
                    <span className="font-display text-sm font-bold tracking-tight text-white/95">
                      Artha Personal
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] font-medium text-white/80">
                    {form.currency} · {form.payCycle.frequency === 'monthly' ? `Tgl ${form.payCycle.dayOfMonth}` : `${form.payCycle.intervalDays} hari`}
                  </span>
                </div>

                <div className="relative z-10 mt-6 flex items-center gap-4">
                  {form.userAvatar && !avatarImgError ? (
                    <img
                      src={avatarSrc}
                      alt={form.userName || 'Foto Profil'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarImgError(true)}
                      className="h-14 w-14 shrink-0 rounded-full border-2 border-white/60 object-cover shadow-md"
                    />
                  ) : (
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/50 text-lg font-bold text-white shadow-md"
                      style={{ backgroundColor: form.userAvatarColor }}
                    >
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold tracking-tight text-white">
                      {form.userName.trim() || 'Nama Anda'}
                    </p>
                    <p className="truncate text-xs font-medium text-white/80">
                      {form.userTitle.trim() || 'Perencana Keuangan Pribadi'}
                    </p>
                  </div>
                </div>

                {form.userBio.trim() ? (
                  <p className="relative z-10 mt-4 line-clamp-2 text-xs leading-relaxed text-white/85">
                    “{form.userBio.trim()}”
                  </p>
                ) : (
                  <p className="relative z-10 mt-4 text-xs text-white/65">
                    Fokus finansial Anda akan tampil di kartu identitas ini.
                  </p>
                )}

                <div className="relative z-10 mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-xs">
                  <div>
                    <span className="block text-[10.5px] text-white/65">Target Masuk</span>
                    <span className="mt-0.5 block font-mono-num font-bold text-white">
                      {form.monthlyIncomeTarget > 0
                        ? previewCurrencyFormat(form.monthlyIncomeTarget)
                        : 'Fleksibel'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-white/65">Tabungan</span>
                    <span className="mt-0.5 block font-mono-num font-bold text-white">
                      {form.savingsTargetPct}% / bln
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-white/65">Dana Darurat</span>
                    <span className="mt-0.5 block font-mono-num font-bold text-white">
                      {form.emergencyFundMonths} bln
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Progress Stepper Bar (Mobile & Desktop visual anchor) */}
              <div className="flex items-center gap-2 pt-1" aria-hidden="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                      step >= n
                        ? 'bg-emerald-600 dark:bg-[#30D158]'
                        : 'bg-black/[0.08] dark:bg-white/[0.12]'
                    }`}
                  />
                ))}
              </div>
            </aside>

            {/* Right Column: Interactive Step Form Card */}
            <section className="ios-card overflow-hidden lg:col-span-7">
              <div className="p-5 sm:p-7">
                {error && (
                  <div
                    role="alert"
                    className="mb-5 rounded-2xl bg-red-500/10 px-4 py-3 text-xs font-semibold text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
                  >
                    {error}
                  </div>
                )}

                <AnimatePresence mode="wait" initial={false}>
                  {step === 1 && (
                    <motion.div
                      key="step-1"
                      initial={{ opacity: 0, x: direction * 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction * -20 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-5"
                    >
                      {/* Avatar Picker Row */}
                      <div className="flex flex-col gap-4 rounded-2xl bg-black/[0.025] p-4 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3.5">
                          <div className="relative shrink-0">
                            {form.userAvatar && !avatarImgError ? (
                              <img
                                src={avatarSrc}
                                alt="Preview Avatar"
                                referrerPolicy="no-referrer"
                                onError={() => setAvatarImgError(true)}
                                className="h-14 w-14 rounded-full border-2 border-white object-cover shadow-sm dark:border-white/20"
                              />
                            ) : (
                              <div
                                className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-white text-base font-bold text-white shadow-sm dark:border-white/20"
                                style={{ backgroundColor: form.userAvatarColor }}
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
                              aria-label="Pilih foto profil"
                            />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              Foto atau Warna Monogram
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-zinc-400">
                              Unggah foto sendiri atau pilih warna inisial favorit
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-nowrap items-center gap-2">
                          {AVATAR_COLOR_OPTIONS.map((hex) => {
                            const selected = !form.userAvatar && form.userAvatarColor === hex;
                            return (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => {
                                  trigger('selection');
                                  updateForm('userAvatarColor', hex);
                                  updateForm('userAvatar', '');
                                }}
                                aria-label={`Pilih warna avatar ${hex}`}
                                className={`h-5 w-5 shrink-0 rounded-full transition-transform ${
                                  selected
                                    ? 'scale-115 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#1C1C1E]'
                                    : 'hover:scale-105'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="onb-name"
                          className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                        >
                          Nama Lengkap atau Nama Panggilan <span className="text-rose-500">*</span>
                        </label>
                        <input
                          id="onb-name"
                          type="text"
                          required
                          value={form.userName}
                          onChange={(e) => updateForm('userName', e.target.value)}
                          placeholder="misal: Raka Pratama"
                          className="ios-input mt-1.5 w-full px-4 py-3 text-sm font-medium text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="onb-title"
                          className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                        >
                          Profesi / Aktivitas Utama
                        </label>
                        <input
                          id="onb-title"
                          type="text"
                          value={form.userTitle}
                          onChange={(e) => updateForm('userTitle', e.target.value)}
                          placeholder="misal: Product Designer, Karyawan, Mahasiswa"
                          className="ios-input mt-1.5 w-full px-4 py-3 text-sm text-slate-900 dark:text-white"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ROLE_SUGGESTIONS.map((role) => {
                            const active = form.userTitle === role;
                            return (
                              <button
                                key={role}
                                type="button"
                                onClick={() => {
                                  trigger('selection');
                                  updateForm('userTitle', role);
                                }}
                                className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-600/12 text-emerald-700 dark:border-[#30D158] dark:bg-[#30D158]/16 dark:text-[#30D158]'
                                    : 'border-black/[0.08] bg-black/[0.025] text-slate-600 hover:bg-black/[0.05] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-300'
                                }`}
                              >
                                {role}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="onb-email"
                            className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                          >
                            Email (Opsional)
                          </label>
                          <input
                            id="onb-email"
                            type="email"
                            value={form.userEmail}
                            onChange={(e) => updateForm('userEmail', e.target.value)}
                            placeholder="nama@email.com"
                            className="ios-input mt-1.5 w-full px-4 py-3 text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="onb-bio"
                            className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                          >
                            Motto / Target Utama (Opsional)
                          </label>
                          <input
                            id="onb-bio"
                            type="text"
                            value={form.userBio}
                            onChange={(e) => updateForm('userBio', e.target.value)}
                            placeholder="misal: Dana darurat 12 bulan"
                            className="ios-input mt-1.5 w-full px-4 py-3 text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, x: direction * 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction * -20 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="onb-currency"
                            className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                          >
                            Mata Uang Utama
                          </label>
                          <select
                            id="onb-currency"
                            value={form.currency}
                            onChange={(e) => updateForm('currency', e.target.value as CurrencyCode)}
                            className="ios-input mt-1.5 w-full px-4 py-3 text-sm text-slate-900 dark:text-white"
                          >
                            <option value="IDR">IDR — Rupiah (Rp)</option>
                            <option value="USD">USD — Dolar AS ($)</option>
                            <option value="SGD">SGD — Dolar Singapura (S$)</option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="onb-income"
                            className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                          >
                            Target Pemasukan Bulanan ({form.currency})
                          </label>
                          <input
                            id="onb-income"
                            type="number"
                            inputMode="numeric"
                            min="0"
                            step="100000"
                            value={form.monthlyIncomeTarget}
                            onChange={(e) =>
                              updateForm(
                                'monthlyIncomeTarget',
                                Math.max(0, Math.round(Number(e.target.value) || 0))
                              )
                            }
                            className="ios-input mt-1.5 w-full px-4 py-3 font-mono-num text-sm text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="onb-emergency"
                            className="block text-xs font-semibold text-slate-700 dark:text-zinc-200"
                          >
                            Target Dana Darurat & Tabungan
                          </label>
                          <div className="mt-1.5 grid grid-cols-2 gap-2">
                            <select
                              id="onb-emergency"
                              aria-label="Target dana darurat dalam bulan"
                              value={form.emergencyFundMonths}
                              onChange={(e) =>
                                updateForm('emergencyFundMonths', Number(e.target.value) || 6)
                              }
                              className="ios-input w-full py-3 pl-3 pr-7 font-mono-num text-xs font-medium text-slate-900 dark:text-white"
                            >
                              {[3, 6, 9, 12, 18].map((m) => (
                                <option key={m} value={m}>
                                  {m} bulan
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Target rasio tabungan bulanan"
                              value={form.savingsTargetPct}
                              onChange={(e) =>
                                updateForm('savingsTargetPct', Number(e.target.value) || 20)
                              }
                              className="ios-input w-full py-3 pl-3 pr-7 font-mono-num text-xs font-medium text-slate-900 dark:text-white"
                            >
                              {[10, 15, 20, 30, 40, 50].map((pct) => (
                                <option key={pct} value={pct}>
                                  {pct}% / bln
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <PayCycleFields value={form.payCycle} onChange={(payCycle) => updateForm('payCycle', payCycle)} />

                      {/* Live Theme & Ambient Selector */}
                      <div className="space-y-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                            Pilih Tema & Gaya Layar (Pratinjau Langsung)
                          </span>
                          <div className="inline-flex rounded-xl bg-black/[0.05] p-1 dark:bg-white/[0.07]">
                            {([
                              { id: 'iphone' as DisplayStyle, label: 'Gaya iPhone' },
                              { id: 'classic' as DisplayStyle, label: 'Standar' },
                            ]).map((st) => {
                              const active = form.displayStyle === st.id;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => {
                                    trigger('selection');
                                    updateForm('displayStyle', st.id);
                                    onLiveAppearanceChange({ displayStyle: st.id });
                                  }}
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                                    active
                                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2C2C2E] dark:text-white'
                                      : 'text-slate-600 dark:text-zinc-400'
                                  }`}
                                >
                                  <Smartphone className="h-3 w-3" />
                                  <span>{st.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {([
                            { id: 'light' as ThemeMode, label: 'Terang', icon: Sun },
                            { id: 'ambient-light' as ThemeMode, label: 'Ambient Cahaya', icon: Aperture },
                            { id: 'dark' as ThemeMode, label: 'Gelap', icon: Moon },
                            { id: 'ambient-dark' as ThemeMode, label: 'Ambient Malam', icon: MoonStar },
                          ]).map((t) => {
                            const Icon = t.icon;
                            const active = form.theme === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => {
                                  trigger('selection');
                                  updateForm('theme', t.id);
                                  onLiveAppearanceChange({ theme: t.id });
                                }}
                                aria-pressed={active}
                                className={`flex min-h-[58px] flex-col items-start justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-left text-[11.5px] font-semibold leading-tight transition-all ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:border-[#30D158] dark:bg-[#30D158]/16 dark:text-[#30D158]'
                                    : 'border-black/[0.08] bg-black/[0.02] text-slate-700 hover:bg-black/[0.05] dark:border-white/[0.1] dark:bg-white/[0.03] dark:text-zinc-300'
                                }`}
                              >
                                <Icon className="h-4 w-4 shrink-0" />
                                <span>{t.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11.5px] text-slate-500 dark:text-zinc-400">
                            Spektrum Cahaya:
                          </span>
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
                            const active = form.ambientPalette === pal.id;
                            return (
                              <button
                                key={pal.id}
                                type="button"
                                onClick={() => {
                                  trigger('selection');
                                  const nextTheme: ThemeMode =
                                    form.theme === 'dark'
                                      ? 'ambient-dark'
                                      : form.theme === 'light'
                                      ? 'ambient-light'
                                      : form.theme;
                                  updateForm('ambientPalette', pal.id);
                                  updateForm('theme', nextTheme);
                                  onLiveAppearanceChange({
                                    ambientPalette: pal.id,
                                    theme: nextTheme,
                                  });
                                }}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:border-[#30D158] dark:bg-[#30D158]/16 dark:text-[#30D158]'
                                    : 'border-black/[0.08] bg-black/[0.025] text-slate-600 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-300'
                                }`}
                              >
                                <span
                                  className="h-3 w-3 rounded-full shrink-0"
                                  style={{ background: pal.swatch }}
                                  aria-hidden="true"
                                />
                                <span>{pal.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 3 && (
                    <motion.div
                      key="step-3"
                      initial={{ opacity: 0, x: direction * 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction * -20 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            trigger('selection');
                            setStartMode('empty');
                          }}
                          aria-pressed={startMode === 'empty'}
                          className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                            startMode === 'empty'
                              ? 'border-emerald-600 bg-emerald-600/8 ring-2 ring-emerald-600/15 dark:border-[#30D158] dark:bg-[#30D158]/12 dark:ring-[#30D158]/20'
                              : 'border-black/[0.08] bg-black/[0.02] hover:bg-black/[0.04] dark:border-white/[0.1] dark:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                startMode === 'empty'
                                  ? 'bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black'
                                  : 'bg-black/[0.06] text-slate-600 dark:bg-white/[0.08] dark:text-zinc-300'
                              }`}
                            >
                              <FilePlus2 className="h-4 w-4" />
                            </span>
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#30D158]">
                              Direkomendasikan
                            </span>
                          </div>
                          <p className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                            Buku Pribadi Kosong
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                            Mulai bersih dengan Rekening Utama & Dompet Tunai Anda sendiri tanpa data simulasi.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            trigger('selection');
                            setStartMode('demo');
                          }}
                          aria-pressed={startMode === 'demo'}
                          className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                            startMode === 'demo'
                              ? 'border-emerald-600 bg-emerald-600/8 ring-2 ring-emerald-600/15 dark:border-[#30D158] dark:bg-[#30D158]/12 dark:ring-[#30D158]/20'
                              : 'border-black/[0.08] bg-black/[0.02] hover:bg-black/[0.04] dark:border-white/[0.1] dark:bg-white/[0.03]'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span
                              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                                startMode === 'demo'
                                  ? 'bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black'
                                  : 'bg-black/[0.06] text-slate-600 dark:bg-white/[0.08] dark:text-zinc-300'
                              }`}
                            >
                              <Layers className="h-4 w-4" />
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                              6 Bulan Contoh
                            </span>
                          </div>
                          <p className="mt-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                            Jelajahi Data Simulasi
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                            Coba grafik, anggaran 50/30/20, dan portofolio dengan transaksi contoh siap pakai.
                          </p>
                        </button>
                      </div>

                      {startMode === 'empty' && (
                        <div className="rounded-2xl bg-black/[0.025] p-4 dark:bg-white/[0.04] space-y-3">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-zinc-100">
                            <Wallet className="h-4 w-4 text-emerald-600 dark:text-[#30D158]" />
                            <span>Saldo Awal Rekening (Opsional)</span>
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="onb-bank-bal"
                                className="block text-[11.5px] font-medium text-slate-600 dark:text-zinc-300"
                              >
                                Rekening Utama ({form.currency})
                              </label>
                              <input
                                id="onb-bank-bal"
                                type="number"
                                inputMode="numeric"
                                min="0"
                                value={form.initialBankBalance}
                                onChange={(e) =>
                                  updateForm(
                                    'initialBankBalance',
                                    Math.max(0, Math.round(Number(e.target.value) || 0))
                                  )
                                }
                                placeholder="0"
                                className="ios-input mt-1 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="onb-cash-bal"
                                className="block text-[11.5px] font-medium text-slate-600 dark:text-zinc-300"
                              >
                                Dompet Tunai ({form.currency})
                              </label>
                              <input
                                id="onb-cash-bal"
                                type="number"
                                inputMode="numeric"
                                min="0"
                                value={form.initialCashBalance}
                                onChange={(e) =>
                                  updateForm(
                                    'initialCashBalance',
                                    Math.max(0, Math.round(Number(e.target.value) || 0))
                                  )
                                }
                                placeholder="0"
                                className="ios-input mt-1 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-black/[0.06] bg-black/[0.02] px-4 py-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
                        <div className="flex items-start gap-3">
                          <Compass className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-[#30D158]" />
                          <div>
                            <span className="block text-xs font-semibold text-slate-900 dark:text-white">
                              Tampilkan Panduan Penggunaan Interaktif
                            </span>
                            <span className="mt-0.5 block text-[11.5px] text-slate-500 dark:text-zinc-400">
                              Tur beranimasi menyorot tombol dan fitur utama agar langsung mahir
                            </span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={form.startTourAfter}
                          onChange={(e) => {
                            trigger('selection');
                            updateForm('startTourAfter', e.target.checked);
                          }}
                          className="h-5 w-5 rounded accent-emerald-600 dark:accent-[#30D158]"
                        />
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Sticky-safe Card Footer Navigation */}
              <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] bg-black/[0.015] px-5 py-4 dark:border-white/[0.08] dark:bg-white/[0.02] sm:px-7">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.14]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Kembali</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-zinc-400">
                    Bisa diubah lagi kapan saja
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap"
                >
                  {step < 3 && !(profileOnly && step === 2) ? (
                    <>
                      <span>Lanjut</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" />
                      <span>{profileOnly ? 'Simpan Profil' : 'Mulai Gunakan Artha'}</span>
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
