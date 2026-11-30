import React from 'react';
import { AlertTriangle, Check, CheckCircle2, Pencil, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import type { FinanceState } from '../types/finance';
import {
  compute503020Breakdown,
  computeBudgetStatuses,
  computeCategoryBreakdown,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatCycleRangeLabel,
  getEffectiveDaysElapsed,
  normalizePayCycle,
} from '../utils/finance';
import { useHaptic } from '../hooks/useHaptic';

interface BudgetsViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
  onSaveBudget: (categoryId: string, limit: number) => void;
  onDeleteBudget: (budgetId: string) => void;
}

export function BudgetsView({
  state,
  activeMonth,
  todayStr,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsViewProps) {
  const { trigger } = useHaptic();
  const { currency, privacyMode } = state.settings;
  const payCycle = normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay);
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const warnPct = state.settings.budgetAlertThresholdPct ?? 80;
  const cycleLabel = formatCycleRangeLabel(activeMonth, payCycle);
  const daysElapsed = getEffectiveDaysElapsed(activeMonth, todayStr, payCycle);

  const statuses = computeBudgetStatuses(
    state.budgets,
    state.transactions,
    state.categories,
    activeMonth,
    daysElapsed,
    payCycle,
    warnPct
  );
  const alloc = compute503020Breakdown(
    state.transactions,
    state.categories,
    activeMonth,
    payCycle
  );
  const expenseBreakdown = computeCategoryBreakdown(
    state.transactions,
    state.categories,
    activeMonth,
    'expense',
    payCycle
  );

  const budgetedSet = new Set(state.budgets.map((b) => b.categoryId));
  const unbudgetedSpending = expenseBreakdown.filter((item) => !budgetedSet.has(item.categoryId));

  const totalBudget = statuses.reduce((s, b) => s + b.limit, 0);
  const totalSpent = statuses.reduce((s, b) => s + b.spent, 0);
  const totalRemaining = totalBudget - totalSpent;

  const expenseCategories = state.categories.filter((c) => c.type === 'expense');
  const [selectedCat, setSelectedCat] = React.useState(expenseCategories[0]?.id ?? '');
  const [limitInput, setLimitInput] = React.useState('1500000');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [editingBudgetId, setEditingBudgetId] = React.useState<string | null>(null);
  const [inlineLimit, setInlineLimit] = React.useState('');

  const handleAddOrUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(limitInput);
    if (!Number.isFinite(num) || num <= 0) {
      trigger('error');
      setFormError('Batas anggaran harus lebih besar dari 0.');
      return;
    }
    setFormError(null);
    trigger('success');
    onSaveBudget(selectedCat, Math.round(num));
  };

  return (
    <div className="space-y-6">
      {/* Top Summary & 50/30/20 Diagnostic */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ios-card p-6 lg:col-span-7">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Ringkasan Anggaran ({cycleLabel})
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Total Dianggarkan</span>
              <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(totalBudget, currency, privacyMode, false, rates)}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Terpakai</span>
              <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                {formatCurrency(totalSpent, currency, privacyMode, false, rates)}
              </p>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-zinc-400">Sisa Anggaran</span>
              <p
                className={`mt-1 font-mono-num text-xl font-bold ${
                  totalRemaining < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-[#30D158]'
                }`}
              >
                {formatCurrency(totalRemaining, currency, privacyMode, false, rates)}
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <span>Diagnostik Aturan 50 / 30 / 20</span>
              <span className="font-mono-num">
                Kebutuhan {alloc.needsPct}% · Keinginan {alloc.wantsPct}% · Tabungan {alloc.savingsPct}%
              </span>
            </div>
            <div className="mt-2.5 flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-black/[0.05] p-0.5 dark:bg-white/[0.07]">
              {alloc.needsPct > 0 && (
                <div
                  style={{ width: `${Math.min(100, alloc.needsPct)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-[#30D158] dark:to-emerald-400"
                />
              )}
              {alloc.wantsPct > 0 && (
                <div
                  style={{ width: `${Math.min(100, alloc.wantsPct)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 dark:from-[#FF9F0A] dark:to-amber-400"
                />
              )}
              {alloc.savingsPct > 0 && (
                <div
                  style={{ width: `${Math.min(100, alloc.savingsPct)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#007AFF] to-sky-400 dark:from-[#0A84FF] dark:to-sky-400"
                />
              )}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-slate-500 dark:text-zinc-400">
              <div>
                <span className="font-semibold text-slate-800 dark:text-zinc-200">Kebutuhan (50%)</span>
                <p className="font-mono-num">{formatCurrency(alloc.needsSpent, currency, privacyMode, false, rates)}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-zinc-200">Keinginan (30%)</span>
                <p className="font-mono-num">{formatCurrency(alloc.wantsSpent, currency, privacyMode, false, rates)}</p>
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-zinc-200">Tabungan (20%)</span>
                <p className="font-mono-num">{formatCurrency(alloc.savingsSurplus, currency, privacyMode, false, rates)}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Add or Update Budget Form */}
        <section className="ios-card p-6 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Atur Batas Kategori
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Tambahkan anggaran baru atau perbarui batas kategori yang sudah ada.
          </p>
          <form onSubmit={handleAddOrUpdate} className="mt-4 space-y-4">
            {formError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}
            <div>
              <label htmlFor="budget-cat" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Kategori Pengeluaran
              </label>
              <select
                id="budget-cat"
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Batas Bulanan (IDR)
              </label>
              <input
                id="budget-limit"
                type="number"
                min="1"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#30D158] dark:text-black"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan Batas Anggaran</span>
            </button>
          </form>
        </section>
      </div>

      {/* Category Budgets Inset List */}
      <section className="ios-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Rincian Anggaran per Kategori
          </h2>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Ambang peringatan: <strong className="font-mono-num text-slate-800 dark:text-zinc-200">{warnPct}%</strong>
          </span>
        </div>
        {statuses.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-zinc-400">
            Belum ada anggaran kategori. Gunakan formulir di atas untuk membuat batas anggaran pertama Anda.
          </div>
        ) : (
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {statuses.map((b) => {
              const isEditing = editingBudgetId === b.budgetId;
              return (
                <div key={b.budgetId} className="px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: b.color }}
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {b.categoryName}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                        Terpakai{' '}
                        <span className="font-mono-num font-semibold text-slate-800 dark:text-zinc-200">
                          {formatCurrency(b.spent, currency, privacyMode, false, rates)}
                        </span>{' '}
                        dari{' '}
                        <span className="font-mono-num">
                          {formatCurrency(b.limit, currency, privacyMode, false, rates)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          Batas harian aman:{' '}
                          <strong className="font-mono-num">
                            {formatCurrency(b.dailyAllowance, currency, privacyMode, false, rates)}/hr
                          </strong>
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const n = Number(inlineLimit);
                            if (Number.isFinite(n) && n > 0) {
                              trigger('success');
                              onSaveBudget(b.categoryId, Math.round(n));
                              setEditingBudgetId(null);
                            } else {
                              trigger('error');
                            }
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            type="number"
                            min="1"
                            required
                            aria-label={`Ubah batas ${b.categoryName}`}
                            value={inlineLimit}
                            onChange={(e) => setInlineLimit(e.target.value)}
                            className="ios-input w-28 px-2.5 py-1.5 font-mono-num text-xs text-slate-900 dark:text-white"
                          />
                          <button
                            type="submit"
                            aria-label={`Simpan batas ${b.categoryName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              trigger('light');
                              setEditingBudgetId(null);
                            }}
                            aria-label={`Batal ubah ${b.categoryName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 dark:bg-white/[0.08] dark:text-zinc-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <>
                          <span
                            className={`mr-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                              b.status === 'over'
                                ? 'text-red-600 dark:text-red-400'
                                : b.status === 'warning'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-emerald-700 dark:text-[#30D158]'
                            }`}
                          >
                            {b.status === 'over' ? (
                              <ShieldAlert className="h-4 w-4" />
                            ) : b.status === 'warning' ? (
                              <AlertTriangle className="h-4 w-4" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" />
                            )}
                            <span>
                              {b.status === 'over'
                                ? 'Melebihi Batas'
                                : b.status === 'warning'
                                ? 'Mendekati Batas'
                                : 'Aman'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{b.utilizationPct}%</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              trigger('light');
                              setEditingBudgetId(b.budgetId);
                              setInlineLimit(String(b.limit));
                            }}
                            aria-label={`Ubah batas ${b.categoryName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-black/[0.05] hover:text-slate-900 dark:hover:bg-white/[0.08] dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              trigger('warning');
                              onDeleteBudget(b.budgetId);
                            }}
                            aria-label={`Hapus anggaran ${b.categoryName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="relative mt-3 h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        b.status === 'over'
                          ? 'bg-gradient-to-r from-rose-500 to-red-500 dark:from-[#FF453A] dark:to-rose-500'
                          : b.status === 'warning'
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 dark:from-[#FFD60A] dark:to-[#FF9F0A]'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-[#30D158] dark:to-teal-400'
                      }`}
                      style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                    />
                    <span
                      aria-hidden="true"
                      title={`Ambang batas ${warnPct}%`}
                      className="absolute inset-y-0 w-0.5 bg-slate-900/20 dark:bg-white/30"
                      style={{ left: `${warnPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Unbudgeted Spending Callout */}
      {unbudgetedSpending.length > 0 && (
        <section className="ios-card overflow-hidden">
          <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Pengeluaran Tanpa Batas Anggaran ({cycleLabel})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Kategori di bawah ini memiliki transaksi keluar pada siklus aktif namun belum memiliki pagu bulanan.
            </p>
          </div>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {unbudgetedSpending.map((item) => (
              <div key={item.categoryId} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-slate-900 dark:text-white">
                    {item.categoryName}
                  </span>
                  <span className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                    ({item.count} transaksi · {formatCurrency(item.amount, currency, privacyMode, false, rates)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    trigger('success');
                    const suggestedLimit = Math.max(250000, Math.ceil(item.amount / 100000) * 100000);
                    onSaveBudget(item.categoryId, suggestedLimit);
                  }}
                  className="rounded-full bg-black/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors"
                >
                  + Pasang Batas
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
