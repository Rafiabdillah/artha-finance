import React from 'react';
import type { FinanceState } from '../types/finance';
import {
  calculateEmergencyRunwayMonths,
  computeAccountSummary,
  computeCategoryBreakdown,
  computeMonthlyCashflow,
  computeMonthlyTrend,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatCycleRangeLabel,
  formatDateShort,
  getEffectiveDaysElapsed,
  isDateInCycle,
  normalizePayCycle,
} from '../utils/finance';
import { CashflowChart } from './CashflowChart';
import { CategoryDonutChart } from './CategoryDonutChart';

interface AnalyticsViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
}

export function AnalyticsView({ state, activeMonth, todayStr }: AnalyticsViewProps) {
  const { currency, privacyMode } = state.settings;
  const payCycle = React.useMemo(
    () => normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay),
    [state.settings.payCycle, state.settings.cycleStartDay],
  );
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const savingsTarget = state.settings.savingsTargetPct ?? 20;
  const cycleLabel = formatCycleRangeLabel(activeMonth, payCycle);
  const daysElapsed = getEffectiveDaysElapsed(activeMonth, todayStr, payCycle);

  const summary = React.useMemo(
    () => computeAccountSummary(state.accounts, state.debts, rates),
    [state.accounts, state.debts, rates],
  );
  const trend = React.useMemo(
    () => computeMonthlyTrend(state.transactions, activeMonth, 6, payCycle),
    [state.transactions, activeMonth, payCycle],
  );
  const currentCf = React.useMemo(
    () => computeMonthlyCashflow(state.transactions, activeMonth, daysElapsed, payCycle),
    [state.transactions, activeMonth, daysElapsed, payCycle],
  );
  const expenseBreakdown = React.useMemo(
    () => computeCategoryBreakdown(state.transactions, state.categories, activeMonth, 'expense', payCycle),
    [state.transactions, state.categories, activeMonth, payCycle],
  );

  const avg6mExpense = Math.round(trend.reduce((sum, point) => sum + point.expense, 0) / Math.max(1, trend.length));
  const avg6mIncome = Math.round(trend.reduce((sum, point) => sum + point.income, 0) / Math.max(1, trend.length));
  const runwayMonths = calculateEmergencyRunwayMonths(summary.liquidCash, avg6mExpense);
  const debtToAssetPct =
    summary.totalAssets > 0
      ? Math.round((summary.liabilities / summary.totalAssets) * 1000) / 10
      : 0;

  const topExpenses = React.useMemo(
    () => state.transactions
      .filter((t) => t.type === 'expense' && isDateInCycle(t.date, activeMonth, payCycle))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5),
    [state.transactions, activeMonth, payCycle],
  );

  const catMap = React.useMemo(() => new Map(state.categories.map((c) => [c.id, c])), [state.categories]);

  return (
    <div className="space-y-6">
      {/* Financial Health Ratios */}
      <section aria-label="Indikator Kesehatan Finansial" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Ketahanan Kas Likuid (Runway)
          </span>
          <p className="mt-2 font-mono-num text-[24px] font-bold tracking-tight text-slate-900 dark:text-white">
            {runwayMonths} Bulan
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Berdasarkan rata-rata keluar {formatCurrency(avg6mExpense, currency, privacyMode, true, rates)}/bln
          </p>
        </div>

        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Rasio Tabungan ({cycleLabel})
          </span>
          <p
            className={`mt-2 font-mono-num text-[24px] font-bold tracking-tight ${
              currentCf.savingsRate >= savingsTarget
                ? 'text-emerald-600 dark:text-[#30D158]'
                : 'text-amber-600 dark:text-[#FF9F0A]'
            }`}
          >
            {currentCf.savingsRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {currentCf.savingsRate >= savingsTarget
              ? `Melampaui target ideal ${savingsTarget}%`
              : `Di bawah target ideal ${savingsTarget}%`}
          </p>
        </div>

        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Rasio Utang terhadap Aset
          </span>
          <p className="mt-2 font-mono-num text-[24px] font-bold tracking-tight text-slate-900 dark:text-white">
            {debtToAssetPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {debtToAssetPct <= 30 ? 'Sehat (< 30% total aset)' : 'Perlu pengurangan utang'}
          </p>
        </div>

        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Rata-Rata Pemasukan (6 Periode)
          </span>
          <p className="mt-2 font-mono-num text-[24px] font-bold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(avg6mIncome, currency, privacyMode, true, rates)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Surplus rata-rata {formatCurrency(avg6mIncome - avg6mExpense, currency, privacyMode, true, rates)}/bln
          </p>
        </div>
      </section>

      {/* Main Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ios-card p-6 lg:col-span-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Distribusi Pengeluaran ({cycleLabel})
          </h2>
          <p className="mb-5 mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Termasuk alokasi dari transaksi split per kategori
          </p>
          <CategoryDonutChart
            items={expenseBreakdown}
            currency={currency}
            privacyMode={privacyMode}
            exchangeRates={rates}
          />
        </section>

        <section className="ios-card p-6 lg:col-span-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Tren Arus Kas 6 Periode
          </h2>
          <p className="mb-5 mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Pemasukan, pengeluaran, dan surplus bersih per siklus
          </p>
          <CashflowChart
            data={trend}
            currency={currency}
            privacyMode={privacyMode}
            exchangeRates={rates}
          />
        </section>
      </div>

      {/* Top 5 Largest Expenses & 6-Month Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="ios-card overflow-hidden lg:col-span-5">
          <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              5 Pengeluaran Terbesar ({cycleLabel})
            </h2>
          </div>
          {topExpenses.length === 0 ? (
            <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-zinc-400">
              Tidak ada pengeluaran pada periode ini.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {topExpenses.map((tx, idx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 px-6 py-3.5 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      0{idx + 1}. {tx.merchant}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {tx.splits && tx.splits.length > 0
                        ? `Pecahan (${tx.splits.length} kategori)`
                        : catMap.get(tx.categoryId)?.name ?? 'Lainnya'}{' '}
                      · {formatDateShort(tx.date)}
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-semibold text-slate-900 dark:text-white shrink-0">
                    {formatCurrency(tx.amount, currency, privacyMode, false, rates)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ios-card overflow-hidden lg:col-span-7">
          <div className="border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Ringkasan Kinerja Bulanan
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-black/[0.06] bg-black/[0.02] font-semibold text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                  <th className="px-5 py-3">Periode</th>
                  <th className="px-5 py-3 text-right">Pemasukan</th>
                  <th className="px-5 py-3 text-right">Pengeluaran</th>
                  <th className="px-5 py-3 text-right">Surplus Bersih</th>
                  <th className="px-5 py-3 text-right">Rasio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {trend.map((row) => (
                  <tr key={row.monthKey} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                      {row.label}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-emerald-600 dark:text-[#30D158]">
                      {formatCurrency(row.income, currency, privacyMode, false, rates)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-slate-700 dark:text-zinc-300">
                      {formatCurrency(row.expense, currency, privacyMode, false, rates)}
                    </td>
                    <td
                      className={`px-5 py-3 text-right font-mono-num font-semibold ${
                        row.net >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-[#FF3B30] dark:text-[#FF453A]'
                      }`}
                    >
                      {row.net >= 0 ? '+' : ''}
                      {formatCurrency(row.net, currency, privacyMode, false, rates)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono-num text-slate-600 dark:text-zinc-400">
                      {row.savingsRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
