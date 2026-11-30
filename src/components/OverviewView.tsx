import React from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Landmark,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { AppNavTab, FinanceState, Transaction } from '../types/finance';
import {
  compute503020Breakdown,
  computeAccountSummary,
  computeBudgetStatuses,
  computeMonthlyCashflow,
  computeMonthlyTrend,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatCycleRangeLabel,
  formatDateShort,
  formatNativeCurrency,
  getEffectiveDaysElapsed,
  isBillDueInMonth,
  isDateInCycle,
  normalizePayCycle,
} from '../utils/finance';
import { CashflowChart } from './CashflowChart';
import { useHaptic } from '../hooks/useHaptic';

interface OverviewViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
  onNavigate: (tab: AppNavTab) => void;
  onEditTx: (tx: Transaction) => void;
  onPayBill: (billId: string) => void;
  onOpenNewTx: () => void;
  onStartEmptyWorkspace: () => void;
  onDismissSampleBanner: () => void;
}

export function OverviewView({
  state,
  activeMonth,
  todayStr,
  onNavigate,
  onEditTx,
  onPayBill,
  onOpenNewTx,
  onStartEmptyWorkspace,
  onDismissSampleBanner,
}: OverviewViewProps) {
  const { trigger } = useHaptic();
  const { currency, privacyMode } = state.settings;
  const payCycle = React.useMemo(
    () => normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay),
    [state.settings.payCycle, state.settings.cycleStartDay],
  );
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const warnPct = state.settings.budgetAlertThresholdPct ?? 80;
  const savingsTarget = state.settings.savingsTargetPct ?? 20;
  const cycleLabel = formatCycleRangeLabel(activeMonth, payCycle);
  const daysElapsed = getEffectiveDaysElapsed(activeMonth, todayStr, payCycle);

  const summary = React.useMemo(
    () => computeAccountSummary(state.accounts, state.debts, rates),
    [state.accounts, state.debts, rates],
  );
  const cashflow = React.useMemo(
    () => computeMonthlyCashflow(state.transactions, activeMonth, daysElapsed, payCycle),
    [state.transactions, activeMonth, daysElapsed, payCycle],
  );
  const trend = React.useMemo(
    () => computeMonthlyTrend(state.transactions, activeMonth, 6, payCycle),
    [state.transactions, activeMonth, payCycle],
  );
  const budgets = React.useMemo(
    () => computeBudgetStatuses(state.budgets, state.transactions, state.categories, activeMonth, daysElapsed, payCycle, warnPct),
    [state.budgets, state.transactions, state.categories, activeMonth, daysElapsed, payCycle, warnPct],
  );
  const alloc = React.useMemo(
    () => compute503020Breakdown(state.transactions, state.categories, activeMonth, payCycle),
    [state.transactions, state.categories, activeMonth, payCycle],
  );

  const catMap = React.useMemo(() => new Map(state.categories.map((c) => [c.id, c])), [state.categories]);
  const accMap = React.useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);

  const recentTransactions = React.useMemo(
    () => state.transactions
      .filter((t) => isDateInCycle(t.date, activeMonth, payCycle))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6),
    [state.transactions, activeMonth, payCycle],
  );

  const unpaidBills = React.useMemo(
    () => state.bills.filter((b) => isBillDueInMonth(b, activeMonth) && b.lastPaidMonth !== activeMonth),
    [state.bills, activeMonth],
  );

  return (
    <div className="space-y-6">
      {state.settings.isSampleData && (
        <div className="ios-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <p className="text-xs font-medium text-slate-700 dark:text-zinc-200">
            Menampilkan data contoh awal untuk simulasi. Siap memulai pembukuan pribadi Anda sendiri?
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                trigger('medium');
                onStartEmptyWorkspace();
              }}
              className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black"
            >
              Mulai Pembukuan Kosong
            </button>
            <button
              type="button"
              onClick={() => {
                trigger('light');
                onDismissSampleBanner();
              }}
              className="rounded-full bg-black/[0.05] px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-300"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* 4-Column iOS Grouped KPI Strip */}
      <section data-tour="kpi-strip" aria-label="Ringkasan Metrik Utama" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="ios-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Kekayaan Bersih</span>
            <Landmark className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2 font-mono-num text-[22px] font-bold tracking-tight text-slate-900 dark:text-white sm:text-[26px]">
            {formatCurrency(summary.netWorth, currency, privacyMode, false, rates)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            Aset {formatCurrency(summary.totalAssets, currency, privacyMode, true, rates)} · Utang{' '}
            {formatCurrency(summary.liabilities, currency, privacyMode, true, rates)}
          </p>
        </div>

        <div className="ios-card p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span className="truncate">Pemasukan ({cycleLabel})</span>
            <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-600 dark:text-[#30D158]" />
          </div>
          <p className="mt-2 font-mono-num text-[22px] font-bold tracking-tight text-emerald-700 dark:text-[#30D158] sm:text-[26px]">
            {formatCurrency(cashflow.income, currency, privacyMode, false, rates)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            Kas likuid {formatCurrency(summary.liquidCash, currency, privacyMode, true, rates)}
          </p>
        </div>

        <div className="ios-card p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span className="truncate">Pengeluaran ({cycleLabel})</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2 font-mono-num text-[22px] font-bold tracking-tight text-slate-900 dark:text-white sm:text-[26px]">
            {formatCurrency(cashflow.expense, currency, privacyMode, false, rates)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            Rata-rata {formatCurrency(cashflow.dailyAverageExpense, currency, privacyMode, true, rates)}/hr ·{' '}
            {cashflow.transactionCount} transaksi
          </p>
        </div>

        <div className="ios-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-zinc-400">
            <span>Surplus & Rasio Tabungan</span>
            <TrendingUp className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF]" />
          </div>
          <p
            className={`mt-2 font-mono-num text-[22px] font-bold tracking-tight sm:text-[26px] ${
              cashflow.netCashflow >= 0
                ? 'text-slate-900 dark:text-white'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {cashflow.netCashflow >= 0 ? '+' : ''}
            {formatCurrency(cashflow.netCashflow, currency, privacyMode, false, rates)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            Rasio tabungan{' '}
            <span className="font-mono-num font-semibold text-emerald-700 dark:text-[#30D158]">
              {cashflow.savingsRate}%
            </span>{' '}
            (target {savingsTarget}%)
          </p>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 8 Columns: Cashflow Chart + Recent Transactions */}
        <div className="space-y-6 xl:col-span-8">
          <section className="ios-card p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Arus Kas 6 Periode Terakhir
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Perbandingan pemasukan, pengeluaran, dan surplus bersih per siklus
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('analytics')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#007AFF] transition-colors hover:bg-[#007AFF]/10 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 whitespace-nowrap shrink-0"
              >
                <span>Detail Laporan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <CashflowChart
              data={trend}
              currency={currency}
              privacyMode={privacyMode}
              exchangeRates={rates}
            />
          </section>

          {/* Recent Transactions (Inset Grouped List) */}
          <section className="ios-card overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Transaksi Terbaru
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Aktivitas tercatat pada {cycleLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold text-[#007AFF] transition-colors hover:bg-[#007AFF]/10 dark:text-[#0A84FF] dark:hover:bg-[#0A84FF]/15 whitespace-nowrap shrink-0"
              >
                <span>Semua Transaksi</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-zinc-400">
                  Belum ada transaksi tercatat di {cycleLabel}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    trigger('medium');
                    onOpenNewTx();
                  }}
                  className="mt-3 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black"
                >
                  Catat Transaksi Pertama
                </button>
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {recentTransactions.map((tx) => {
                  const cat = catMap.get(tx.categoryId);
                  const acc = accMap.get(tx.accountId);
                  const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
                  const catLabel =
                    tx.type === 'transfer'
                      ? `${acc?.name ?? ''} ke ${toAcc?.name ?? ''}`
                      : tx.splits && tx.splits.length > 0
                      ? `Pecahan (${tx.splits.length} kategori)`
                      : cat?.name ?? 'Lainnya';

                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            tx.type === 'income'
                              ? 'bg-emerald-500/12 text-emerald-700 dark:bg-[#30D158]/16 dark:text-[#30D158]'
                              : tx.type === 'transfer'
                              ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/16 dark:text-[#0A84FF]'
                              : 'bg-black/[0.05] text-slate-600 dark:bg-white/[0.08] dark:text-zinc-300'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : tx.type === 'transfer' ? (
                            <ArrowLeftRight className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onEditTx(tx)}
                            className="block truncate text-left text-sm font-semibold text-slate-900 transition-colors hover:text-emerald-700 dark:text-white dark:hover:text-[#30D158]"
                          >
                            {tx.merchant}
                          </button>
                          <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                            <span>{catLabel}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{acc?.name}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono-num">{formatDateShort(tx.date)}</span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono-num text-sm font-semibold shrink-0 ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-[#30D158]'
                            : tx.type === 'transfer'
                            ? 'text-[#007AFF] dark:text-[#0A84FF]'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                        {formatCurrency(tx.amount, currency, privacyMode, false, rates)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Accounts, Budget Health, Upcoming Bills */}
        <div className="space-y-6 xl:col-span-4">
          {/* Accounts Snapshot */}
          <section className="ios-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.09]">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Dompet & Rekening
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('accounts')}
                className="text-xs font-semibold text-[#007AFF] hover:underline dark:text-[#0A84FF] whitespace-nowrap shrink-0"
              >
                Kelola
              </button>
            </div>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {state.accounts.slice(0, 5).map((acc) => {
                const nativeCur = acc.currency ?? 'IDR';
                return (
                  <div key={acc.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.04] dark:bg-white/[0.07]">
                        {acc.type === 'credit' ? (
                          <CreditCard className="h-4 w-4 text-red-600 dark:text-red-400" />
                        ) : acc.type === 'investment' ? (
                          <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                        ) : (
                          <Wallet className="h-4 w-4 text-slate-500 dark:text-zinc-400" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {acc.name}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                          {acc.institution}
                          {nativeCur !== 'IDR' ? ` · ${nativeCur}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono-num text-sm font-semibold shrink-0 ${
                        acc.balance < 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {nativeCur === 'IDR'
                        ? formatCurrency(acc.balance, currency, privacyMode, false, rates)
                        : formatNativeCurrency(acc.balance, nativeCur, privacyMode)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Budget Health + 50/30/20 */}
          <section className="ios-card overflow-hidden">
            {(() => {
              const totalBudgetLimit = budgets.reduce((s, b) => s + b.limit, 0);
              const totalBudgetSpent = budgets.reduce((s, b) => s + b.spent, 0);
              const overallPct =
                totalBudgetLimit > 0 ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100) : 0;

              return (
                <>
                  <div className="flex items-start justify-between gap-2 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.09]">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Kesehatan Anggaran
                      </h2>
                      <p className="mt-0.5 font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                        {totalBudgetLimit > 0
                          ? `${formatCurrency(totalBudgetSpent, currency, privacyMode, true, rates)} / ${formatCurrency(totalBudgetLimit, currency, privacyMode, true, rates)} · ${overallPct}% terpakai`
                          : 'Belum ada batas kategori'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('budgets')}
                      className="text-xs font-semibold text-[#007AFF] hover:underline dark:text-[#0A84FF] whitespace-nowrap shrink-0"
                    >
                      Atur
                    </button>
                  </div>

                  {/* Modern Segmented 50/30/20 Gauge */}
                  <div className="border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
                    <div className="mb-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-zinc-300">
                        Alokasi 50 / 30 / 20
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-500 dark:text-zinc-400">
                        Ideal 50% · 30% · 20%
                      </span>
                    </div>

                    <div className="flex h-2.5 w-full gap-1 overflow-hidden rounded-full bg-black/[0.05] p-0.5 dark:bg-white/[0.07]">
                      {alloc.needsPct > 0 && (
                        <div
                          style={{ width: `${Math.min(100, alloc.needsPct)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-[#30D158] dark:to-emerald-400"
                          title={`Kebutuhan ${alloc.needsPct}%`}
                        />
                      )}
                      {alloc.wantsPct > 0 && (
                        <div
                          style={{ width: `${Math.min(100, alloc.wantsPct)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 dark:from-[#FF9F0A] dark:to-amber-400"
                          title={`Keinginan ${alloc.wantsPct}%`}
                        />
                      )}
                      {alloc.savingsPct > 0 && (
                        <div
                          style={{ width: `${Math.min(100, alloc.savingsPct)}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#007AFF] to-sky-400 dark:from-[#0A84FF] dark:to-sky-400"
                          title={`Tabungan ${alloc.savingsPct}%`}
                        />
                      )}
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-[#30D158]" aria-hidden="true" />
                          <span>Kebutuhan</span>
                        </div>
                        <p className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                          {alloc.needsPct}%
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-[#FF9F0A]" aria-hidden="true" />
                          <span>Keinginan</span>
                        </div>
                        <p className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                          {alloc.wantsPct}%
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          <span className="h-2 w-2 rounded-full bg-[#007AFF] dark:bg-[#0A84FF]" aria-hidden="true" />
                          <span>Tabungan</span>
                        </div>
                        <p className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                          {alloc.savingsPct}%
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Modern Category Budget Progress Rows */}
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {budgets.slice(0, 4).map((b) => {
                      const diff = b.limit - b.spent;
                      const barGradient =
                        b.status === 'over'
                          ? 'bg-gradient-to-r from-rose-500 to-red-500 dark:from-[#FF453A] dark:to-rose-500'
                          : b.status === 'warning'
                          ? 'bg-gradient-to-r from-amber-400 to-orange-500 dark:from-[#FFD60A] dark:to-[#FF9F0A]'
                          : 'bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-[#30D158] dark:to-teal-400';

                      return (
                        <button
                          key={b.budgetId}
                          type="button"
                          onClick={() => onNavigate('budgets')}
                          className="block w-full px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: b.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate text-[13px] font-semibold text-slate-900 dark:text-white">
                                {b.categoryName}
                              </span>
                            </div>

                            <span className="inline-flex items-center gap-1 font-mono-num text-xs shrink-0">
                              {b.status === 'over' ? (
                                <ShieldAlert className="h-3.5 w-3.5 text-rose-600 dark:text-[#FF453A]" />
                              ) : b.status === 'warning' ? (
                                <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-[#FF9F0A]" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-[#30D158]" />
                              )}
                              <span
                                className={
                                  b.status === 'over'
                                    ? 'font-bold text-rose-600 dark:text-[#FF453A]'
                                    : b.status === 'warning'
                                    ? 'font-bold text-amber-600 dark:text-[#FF9F0A]'
                                    : 'font-semibold text-slate-700 dark:text-zinc-300'
                                }
                              >
                                {b.utilizationPct}%
                              </span>
                            </span>
                          </div>

                          <div className="mt-1 flex items-center justify-between gap-2 pl-4 font-mono-num text-[11px]">
                            <span className="text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                              {formatCurrency(b.spent, currency, privacyMode, true, rates)} /{' '}
                              {formatCurrency(b.limit, currency, privacyMode, true, rates)}
                            </span>
                            <span
                              className={`whitespace-nowrap ${
                                diff < 0
                                  ? 'font-semibold text-rose-600 dark:text-[#FF453A]'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              {diff < 0
                                ? `Lebih ${formatCurrency(Math.abs(diff), currency, privacyMode, true, rates)}`
                                : `Sisa ${formatCurrency(diff, currency, privacyMode, true, rates)}`}
                            </span>
                          </div>

                          <div className="relative mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                            <div
                              className={`h-full rounded-full transition-all duration-200 ${barGradient}`}
                              style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                            />
                            <span
                              aria-hidden="true"
                              title={`Ambang batas ${warnPct}%`}
                              className="absolute inset-y-0 w-0.5 bg-slate-900/20 dark:bg-white/30"
                              style={{ left: `${warnPct}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </section>

          {/* Upcoming Unpaid Bills */}
          <section className="ios-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.09]">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Tagihan Belum Lunas
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('goals')}
                className="text-xs font-semibold text-[#007AFF] hover:underline dark:text-[#0A84FF] whitespace-nowrap shrink-0"
              >
                Semua
              </button>
            </div>
            {unpaidBills.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
                Semua tagihan rutin bulan ini sudah lunas.
              </div>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {unpaidBills.slice(0, 3).map((bill) => (
                  <div key={bill.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {bill.name}
                      </p>
                      <p className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                        Tgl {bill.dueDay} · {formatCurrency(bill.amount, currency, privacyMode, false, rates)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        trigger('success');
                        onPayBill(bill.id);
                      }}
                      aria-label={`Bayar ${bill.name}`}
                      className="min-h-[34px] shrink-0 rounded-full bg-emerald-600/12 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-600 hover:text-white dark:bg-[#30D158]/16 dark:text-[#30D158] dark:hover:bg-[#30D158] dark:hover:text-black whitespace-nowrap"
                    >
                      Bayar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
