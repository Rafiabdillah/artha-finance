import React from 'react';
import { CalendarDays, CheckCircle2 } from 'lucide-react';
import type { FinanceState } from '../types/finance';
import {
  computeCashflowCalendar,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatDateShort,
  formatMonthLabel,
} from '../utils/finance';

interface CalendarViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
  onPayBill: (billId: string) => void;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function CalendarView({ state, activeMonth, todayStr, onPayBill }: CalendarViewProps) {
  const { currency, privacyMode } = state.settings;
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const cal = React.useMemo(
    () => computeCashflowCalendar(state, activeMonth),
    [state.transactions, state.bills, state.accounts, state.debts, state.settings.exchangeRates, activeMonth],
  );
  const defaultDateForMonth = todayStr.startsWith(activeMonth)
    ? todayStr
    : cal.days[0]?.date ?? `${activeMonth}-01`;
  const [selectedDate, setSelectedDate] = React.useState<string>(defaultDateForMonth);

  React.useEffect(() => {
    setSelectedDate(
      todayStr.startsWith(activeMonth)
        ? todayStr
        : cal.days[0]?.date ?? `${activeMonth}-01`
    );
  }, [activeMonth, todayStr, cal.days.length]);

  const selectedDay = cal.days.find((d) => d.date === selectedDate) ?? cal.days[0];
  const dayTransactions = React.useMemo(
    () => state.transactions.filter((t) => t.date === selectedDay?.date),
    [state.transactions, selectedDay?.date],
  );
  const dayNet = (selectedDay?.income ?? 0) - (selectedDay?.expense ?? 0);

  return (
    <div className="space-y-6">
      {/* Projection Summary Strip */}
      <section aria-label="Ringkasan Proyeksi Kas Bulanan" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Kas Likuid Saat Ini
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(cal.currentLiquidCash, currency, privacyMode, false, rates)}
          </p>
        </div>

        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Tagihan Terjadwal Belum Lunas
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-amber-600 dark:text-[#FF9F0A]">
            -{formatCurrency(cal.scheduledUnpaidTotal, currency, privacyMode, false, rates)}
          </p>
        </div>

        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Proyeksi Saldo Akhir {formatMonthLabel(activeMonth)}
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-emerald-600 dark:text-[#30D158]">
            {formatCurrency(cal.projectedEndBalance, currency, privacyMode, false, rates)}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Calendar Grid */}
        <section className="ios-card p-3.5 sm:p-5 xl:col-span-8">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Kalender Arus Kas · {formatMonthLabel(activeMonth)}
            </h2>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-zinc-400">
              <span>+ Masuk</span>
              <span>- Keluar</span>
              <span>· Tagihan</span>
            </div>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 dark:text-zinc-400 sm:mb-2 sm:gap-1.5">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {Array.from({ length: cal.leadingEmptySlots }).map((_, idx) => (
              <div key={`empty_${idx}`} className="min-h-[54px] rounded-xl bg-black/[0.02] dark:bg-white/[0.02] sm:min-h-[76px]" />
            ))}
            {cal.days.map((day) => {
              const isSelected = day.date === selectedDay?.date;
              const hasBills = day.scheduledBills.length > 0;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  aria-label={`Tanggal ${day.dayNumber} ${formatMonthLabel(activeMonth)}`}
                  className={`flex min-h-[54px] flex-col items-start justify-between rounded-xl p-1.5 text-left transition-colors sm:min-h-[76px] sm:p-2 ${
                    isSelected
                      ? 'bg-emerald-500/10 ring-1.5 ring-emerald-600 dark:bg-[#30D158]/14 dark:ring-[#30D158]'
                      : 'border border-black/[0.06] bg-white hover:bg-black/[0.025] dark:border-white/[0.08] dark:bg-[#2C2C2E]/40 dark:hover:bg-[#2C2C2E]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-0.5">
                    <span
                      className={`font-mono-num text-[11px] font-semibold sm:text-xs ${
                        isSelected
                          ? 'text-emerald-700 dark:text-[#30D158]'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {day.dayNumber}
                    </span>
                    {hasBills && (
                      <span
                        title="Ada tagihan terjadwal"
                        className="text-[9px] font-semibold text-amber-600 dark:text-[#FF9F0A] sm:text-[10px]"
                      >
                        <span className="sm:hidden">•</span>
                        <span className="hidden sm:inline">Tgh</span>
                      </span>
                    )}
                  </div>
                  <div className="w-full space-y-0.5 font-mono-num text-[9px] leading-tight sm:text-[10px]">
                    {day.income > 0 && (
                      <p className="truncate text-emerald-600 dark:text-[#30D158]">
                        +{formatCurrency(day.income, currency, privacyMode, true, rates).replace('Rp ', '')}
                      </p>
                    )}
                    {day.expense > 0 && (
                      <p className="truncate text-slate-600 dark:text-zinc-300">
                        -{formatCurrency(day.expense, currency, privacyMode, true, rates).replace('Rp ', '')}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Detail */}
        <section className="ios-card overflow-hidden xl:col-span-4">
          <div className="border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-600 dark:text-[#30D158]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Detail {selectedDay ? formatDateShort(selectedDay.date) : ''}
              </h2>
            </div>
            {selectedDay && (selectedDay.income > 0 || selectedDay.expense > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-3 font-mono-num text-[11px] text-slate-500 dark:text-zinc-400">
                <span className="text-emerald-600 dark:text-[#30D158]">
                  +{formatCurrency(selectedDay.income, currency, privacyMode, true, rates)}
                </span>
                <span>
                  -{formatCurrency(selectedDay.expense, currency, privacyMode, true, rates)}
                </span>
                <span className="font-semibold text-slate-800 dark:text-zinc-200">
                  Bersih {dayNet >= 0 ? '+' : ''}
                  {formatCurrency(dayNet, currency, privacyMode, true, rates)}
                </span>
              </div>
            )}
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {selectedDay?.scheduledBills.map((bill) => {
              const paid = bill.lastPaidMonth === activeMonth;
              return (
                <div key={bill.id} className="flex items-center justify-between gap-3 bg-amber-500/[0.06] px-5 py-3.5 dark:bg-[#FF9F0A]/[0.08]">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      Tagihan: {bill.name}
                    </p>
                    <p className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                      {formatCurrency(bill.amount, currency, privacyMode, false, rates)}
                    </p>
                  </div>
                  {paid ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-[#30D158]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onPayBill(bill.id)}
                      className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
                    >
                      Bayar
                    </button>
                  )}
                </div>
              );
            })}

            {dayTransactions.length === 0 && (!selectedDay || selectedDay.scheduledBills.length === 0) ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-zinc-400">
                Tidak ada transaksi atau tagihan terjadwal pada tanggal ini.
              </div>
            ) : (
              dayTransactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {tx.merchant}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                      {tx.note || tx.type}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num text-xs font-semibold shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-[#30D158]'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                    {formatCurrency(tx.amount, currency, privacyMode, false, rates)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
