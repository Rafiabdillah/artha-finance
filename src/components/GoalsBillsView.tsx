import React from 'react';
import { CalendarClock, CheckCircle2, Pencil, Plus, Target, Trash2, Zap } from 'lucide-react';
import type { FinanceState, RecurringBill, SavingsGoal } from '../types/finance';
import {
  calculateGoalMonthlyPace,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatDateShort,
  formatMonthLabel,
  getDefaultFutureDate,
  isBillDueInMonth,
} from '../utils/finance';

interface GoalsBillsViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
  onContributeGoal: (goalId: string, amount: number, sourceAccountId: string) => string | null;
  onAddGoal: (input: Omit<SavingsGoal, 'id'>) => void;
  onUpdateGoal: (id: string, patch: Partial<SavingsGoal>) => void;
  onDeleteGoal: (id: string) => void;
  onPayBill: (billId: string) => string | null;
  onProcessAutoBills: () => number;
  onAddBill: (input: Omit<RecurringBill, 'id'>) => void;
  onUpdateBill: (id: string, patch: Partial<RecurringBill>) => void;
  onDeleteBill: (id: string) => void;
}

export function GoalsBillsView({
  state,
  activeMonth,
  todayStr,
  onContributeGoal,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onPayBill,
  onProcessAutoBills,
  onAddBill,
  onUpdateBill,
  onDeleteBill,
}: GoalsBillsViewProps) {
  const { currency, privacyMode } = state.settings;
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;

  const [contributingGoalId, setContributingGoalId] = React.useState<string | null>(null);
  const [contribAmount, setContribAmount] = React.useState('1000000');
  const [contribAccountId, setContribAccountId] = React.useState(state.accounts[0]?.id ?? '');
  const [contribError, setContribError] = React.useState<string | null>(null);

  const [showGoalForm, setShowGoalForm] = React.useState(false);
  const [editingGoalId, setEditingGoalId] = React.useState<string | null>(null);
  const [goalName, setGoalName] = React.useState('');
  const [goalCategory, setGoalCategory] = React.useState('Tujuan Pribadi');
  const [goalCurrent, setGoalCurrent] = React.useState('0');
  const [goalTarget, setGoalTarget] = React.useState('');
  const [goalDate, setGoalDate] = React.useState(() => getDefaultFutureDate(12));
  const [goalAccount, setGoalAccount] = React.useState(state.accounts[0]?.id ?? '');

  const [showBillForm, setShowBillForm] = React.useState(false);
  const [editingBillId, setEditingBillId] = React.useState<string | null>(null);
  const [billName, setBillName] = React.useState('');
  const [billAmount, setBillAmount] = React.useState('');
  const [billDueDay, setBillDueDay] = React.useState('25');
  const [billFrequency, setBillFrequency] = React.useState<'monthly' | 'yearly'>('monthly');
  const [billDueMonth, setBillDueMonth] = React.useState(1);
  const [billCategory, setBillCategory] = React.useState(
    state.categories.find((c) => c.id === 'cat_tagihan')?.id ??
      state.categories.find((c) => c.type === 'expense')?.id ?? ''
  );
  const [billAccount, setBillAccount] = React.useState(state.accounts[0]?.id ?? '');
  const [billAutoPay, setBillAutoPay] = React.useState(false);
  const [billNotice, setBillNotice] = React.useState<string | null>(null);

  const accMap = new Map(state.accounts.map((a) => [a.id, a]));
  const catMap = new Map(state.categories.map((c) => [c.id, c]));

  const billsDueThisMonth = state.bills.filter((bill) => isBillDueInMonth(bill, activeMonth));
  const totalMonthlyBills = billsDueThisMonth.reduce((s, b) => s + b.amount, 0);
  const paidBillsTotal = billsDueThisMonth
    .filter((b) => b.lastPaidMonth === activeMonth)
    .reduce((s, b) => s + b.amount, 0);
  const dueAutoBillsCount = billsDueThisMonth.filter(
    (b) => b.autoPay && b.lastPaidMonth !== activeMonth
  ).length;

  const handleContribSubmit = (e: React.FormEvent, goalId: string) => {
    e.preventDefault();
    const err = onContributeGoal(goalId, Number(contribAmount), contribAccountId);
    if (err) {
      setContribError(err);
    } else {
      setContribError(null);
      setContributingGoalId(null);
    }
  };

  const openEditGoal = (g: SavingsGoal) => {
    setEditingGoalId(g.id);
    setGoalName(g.name);
    setGoalCategory(g.category || 'Tujuan Pribadi');
    setGoalCurrent(String(g.currentAmount));
    setGoalTarget(String(g.targetAmount));
    setGoalDate(g.targetDate);
    setGoalAccount(g.accountId);
    setShowGoalForm(true);
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(goalTarget);
    const cur = Math.max(0, Math.round(Number(goalCurrent) || 0));
    if (!goalName.trim() || !Number.isFinite(t) || t <= 0) return;

    if (editingGoalId) {
      onUpdateGoal(editingGoalId, {
        name: goalName.trim(),
        category: goalCategory.trim() || 'Tujuan Pribadi',
        currentAmount: cur,
        targetAmount: Math.round(t),
        targetDate: goalDate,
        accountId: goalAccount,
      });
      setEditingGoalId(null);
    } else {
      onAddGoal({
        name: goalName.trim(),
        targetAmount: Math.round(t),
        currentAmount: cur,
        targetDate: goalDate,
        accountId: goalAccount,
        category: goalCategory.trim() || 'Tujuan Pribadi',
      });
    }
    setGoalName('');
    setGoalCurrent('0');
    setGoalTarget('');
    setShowGoalForm(false);
  };

  const openEditBill = (b: RecurringBill) => {
    setEditingBillId(b.id);
    setBillName(b.name);
    setBillAmount(String(b.amount));
    setBillDueDay(String(b.dueDay));
    setBillFrequency(b.frequency);
    setBillDueMonth(b.dueMonth ?? 1);
    setBillCategory(b.categoryId);
    setBillAccount(b.accountId);
    setBillAutoPay(b.autoPay);
    setShowBillForm(true);
  };

  const handleSaveBill = (e: React.FormEvent) => {
    e.preventDefault();
    const a = Number(billAmount);
    const d = Number(billDueDay);
    if (!billName.trim() || !Number.isFinite(a) || a <= 0) return;

    const payload = {
      name: billName.trim(),
      amount: Math.round(a),
      categoryId: billCategory,
      accountId: billAccount,
      dueDay: Math.max(1, Math.min(31, Math.round(d) || 1)),
      frequency: billFrequency,
      dueMonth: billFrequency === 'yearly' ? Math.max(1, Math.min(12, billDueMonth)) : undefined,
      autoPay: billAutoPay,
    };

    if (editingBillId) {
      onUpdateBill(editingBillId, payload);
      setEditingBillId(null);
    } else {
      onAddBill(payload);
    }
    setBillName('');
    setBillAmount('');
    setShowBillForm(false);
  };

  const handlePayBillClick = (billId: string) => {
    const err = onPayBill(billId);
    if (err) setBillNotice(err);
    else setBillNotice(null);
  };

  return (
    <div className="space-y-8">
      {/* Savings Goals Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Target Tabungan & Impian
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Hitung otomatis setoran bulanan yang dibutuhkan untuk mencapai tenggat waktu
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingGoalId(null);
              setGoalName('');
              setGoalCategory('Tujuan Pribadi');
              setGoalCurrent('0');
              setGoalTarget('');
              setGoalDate(getDefaultFutureDate(12));
              setShowGoalForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Buat Target Baru</span>
          </button>
        </div>

        {showGoalForm && (
          <form
            onSubmit={handleSaveGoal}
            className="ios-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-6"
          >
            <input
              type="text"
              required
              aria-label="Nama target tabungan"
              placeholder="Nama Target (misal: DP Rumah)"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              aria-label="Kategori target tabungan"
              placeholder="Kategori (misal: Properti)"
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="0"
              aria-label="Saldo terkumpul saat ini"
              placeholder="Terkumpul (IDR)"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              aria-label="Nominal target"
              placeholder="Nominal Target (IDR)"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="date"
              required
              aria-label="Tanggal target tercapai"
              value={goalDate}
              onChange={(e) => setGoalDate(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <div className="flex items-center gap-2">
              <select
                aria-label="Rekening penyimpanan target"
                value={goalAccount}
                onChange={(e) => setGoalAccount(e.target.value)}
                className="ios-input min-w-0 flex-1 px-3 py-2.5 text-xs text-slate-900 dark:text-white"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap transition-colors"
              >
                {editingGoalId ? 'Perbarui' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {state.goals.map((goal) => {
            const pct = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
            const pace = calculateGoalMonthlyPace(goal, todayStr);
            const acc = accMap.get(goal.accountId);
            const isComplete = goal.currentAmount >= goal.targetAmount;

            return (
              <div
                key={goal.id}
                className="ios-card flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                        {goal.category} · {acc?.name ?? 'Rekening'}
                      </p>
                      <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-white">
                        {goal.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditGoal(goal)}
                        aria-label={`Ubah target ${goal.name}`}
                        className="rounded-full p-1.5 text-slate-400 hover:bg-black/[0.06] hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Hapus target ${goal.name}`}
                        className="rounded-full p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <Target className="ml-1 h-4 w-4 text-emerald-600 dark:text-[#30D158]" />
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                        {formatCurrency(goal.currentAmount, currency, privacyMode, false, rates)}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-emerald-600 dark:text-[#30D158]">
                        {pct}%
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                      Target {formatCurrency(goal.targetAmount, currency, privacyMode, false, rates)} ·{' '}
                      {formatDateShort(goal.targetDate)}
                    </p>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-emerald-600 dark:bg-[#30D158] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
                  {!isComplete ? (
                    <p className="mb-3 text-xs text-slate-500 dark:text-zinc-400">
                      Rekomendasi setor:{' '}
                      <strong className="font-mono-num text-slate-800 dark:text-zinc-100">
                        {formatCurrency(pace, currency, privacyMode, false, rates)}/bln
                      </strong>
                    </p>
                  ) : (
                    <p className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-[#30D158]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Target Tercapai
                    </p>
                  )}

                  {contributingGoalId === goal.id ? (
                    <form onSubmit={(e) => handleContribSubmit(e, goal.id)} className="space-y-2.5">
                      {contribError && (
                        <p role="alert" className="text-xs font-medium text-[#FF3B30] dark:text-[#FF453A]">
                          {contribError}
                        </p>
                      )}
                      <input
                        type="number"
                        min="1"
                        required
                        aria-label={`Nominal setoran untuk ${goal.name}`}
                        value={contribAmount}
                        onChange={(e) => setContribAmount(e.target.value)}
                        className="ios-input w-full px-3 py-2 font-mono-num text-xs text-slate-900 dark:text-white"
                      />
                      <select
                        aria-label={`Sumber rekening setoran untuk ${goal.name}`}
                        value={contribAccountId}
                        onChange={(e) => setContribAccountId(e.target.value)}
                        className="ios-input w-full px-3 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            Dari: {a.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 rounded-full bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
                        >
                          Setor
                        </button>
                        <button
                          type="button"
                          onClick={() => setContributingGoalId(null)}
                          className="rounded-full bg-black/[0.05] px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.14] transition-colors"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setContributingGoalId(goal.id);
                        setContribAmount(String(Math.max(500000, pace)));
                        setContribError(null);
                      }}
                      aria-label={`Tambah setoran ke ${goal.name}`}
                      className="w-full rounded-full bg-black/[0.05] py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors"
                    >
                      + Tambah Setoran
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recurring Bills Section */}
      <section className="ios-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Tagihan Rutin & Langganan ({formatMonthLabel(activeMonth)})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Total bulanan{' '}
              <span className="font-mono-num font-semibold text-slate-800 dark:text-zinc-200">
                {formatCurrency(totalMonthlyBills, currency, privacyMode, false, rates)}
              </span>{' '}
              · Lunas{' '}
              <span className="font-mono-num font-semibold text-emerald-600 dark:text-[#30D158]">
                {formatCurrency(paidBillsTotal, currency, privacyMode, false, rates)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {dueAutoBillsCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const processed = onProcessAutoBills();
                  setBillNotice(
                    processed > 0
                      ? `${processed} tagihan Auto-Debit jatuh tempo berhasil diproses.`
                      : 'Belum ada tagihan Auto-Debit yang melewati tanggal jatuh tempo.'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:bg-[#30D158]/16 dark:text-[#30D158] dark:hover:bg-[#30D158]/24 transition-colors whitespace-nowrap"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Proses Auto-Debit</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (showBillForm) {
                  setShowBillForm(false);
                  return;
                }
                setEditingBillId(null);
                setBillName('');
                setBillAmount('');
                setBillDueDay('25');
                setBillFrequency('monthly');
                setBillDueMonth(1);
                setBillAutoPay(false);
                setBillCategory(
                  state.categories.find((c) => c.id === 'cat_tagihan')?.id ??
                    state.categories.find((c) => c.type === 'expense')?.id ?? ''
                );
                setShowBillForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Tagihan</span>
            </button>
          </div>
        </div>

        {billNotice && (
          <div role="status" className="border-b border-black/[0.06] bg-emerald-500/10 px-6 py-2.5 text-xs font-medium text-emerald-700 dark:border-white/[0.08] dark:bg-[#30D158]/15 dark:text-[#30D158]">
            {billNotice}
          </div>
        )}

        {showBillForm && (
          <form
            onSubmit={handleSaveBill}
            className="grid grid-cols-1 gap-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-8"
          >
            <input
              type="text"
              required
              aria-label="Nama tagihan rutin"
              placeholder="Nama Tagihan"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              aria-label="Nominal tagihan"
              placeholder="Nominal (IDR)"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              min="1"
              max="31"
              required
              aria-label="Tanggal jatuh tempo"
              placeholder="Tanggal (1-31)"
              value={billDueDay}
              onChange={(e) => setBillDueDay(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <select
              aria-label="Frekuensi tagihan"
              value={billFrequency}
              onChange={(e) => setBillFrequency(e.target.value as 'monthly' | 'yearly')}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="monthly">Bulanan</option>
              <option value="yearly">Tahunan</option>
            </select>
            {billFrequency === 'yearly' && (
              <select
                aria-label="Bulan jatuh tempo tagihan tahunan"
                value={billDueMonth}
                onChange={(e) => setBillDueMonth(Number(e.target.value))}
                className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                  <option key={month} value={month}>
                    {formatMonthLabel(`2000-${String(month).padStart(2, '0')}`).split(' ')[0]}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Kategori tagihan"
              value={billCategory}
              onChange={(e) => setBillCategory(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            >
              {state.categories
                .filter((c) => c.type === 'expense')
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <select
              aria-label="Rekening pembayar"
              value={billAccount}
              onChange={(e) => setBillAccount(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            >
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={billAutoPay}
                  aria-label="Aktifkan Auto-Debit tagihan"
                  onClick={() => setBillAutoPay((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    billAutoPay
                      ? 'bg-emerald-600 dark:bg-[#30D158]'
                      : 'bg-black/[0.14] dark:bg-white/[0.18]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      billAutoPay ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
                <span className="text-xs font-medium text-slate-600 dark:text-zinc-300">Auto</span>
              </div>
              <button
                type="submit"
                className="flex-1 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
              >
                {editingBillId ? 'Update' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {state.bills.map((bill) => {
            const isDue = isBillDueInMonth(bill, activeMonth);
            const isPaid = isDue && bill.lastPaidMonth === activeMonth;
            const acc = accMap.get(bill.accountId);
            const cat = catMap.get(bill.categoryId);

            return (
              <div key={bill.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                      isPaid
                        ? 'bg-emerald-500/12 text-emerald-600 dark:bg-[#30D158]/16 dark:text-[#30D158]'
                        : 'bg-black/[0.04] text-slate-600 dark:bg-[#2C2C2E] dark:text-zinc-300'
                    }`}
                  >
                    {isPaid ? <CheckCircle2 className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {bill.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                      {bill.frequency === 'yearly'
                        ? `Tahunan: ${formatMonthLabel(`2000-${String(bill.dueMonth ?? 1).padStart(2, '0')}`).split(' ')[0]}`
                        : 'Bulanan'}{' '}
                      tgl {bill.dueDay} · {cat?.name ?? 'Tagihan'} · {acc?.name ?? ''}
                      {bill.autoPay ? ' · Auto-Debit' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                    {formatCurrency(bill.amount, currency, privacyMode, false, rates)}
                  </span>
                  {!isDue ? (
                    <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      Tidak jatuh tempo bulan ini
                    </span>
                  ) : isPaid ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-[#30D158] whitespace-nowrap">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePayBillClick(bill.id)}
                      aria-label={`Bayar tagihan ${bill.name}`}
                      className="rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors whitespace-nowrap"
                    >
                      Bayar Sekarang
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditBill(bill)}
                    aria-label={`Ubah tagihan ${bill.name}`}
                    className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-800 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBill(bill.id)}
                    aria-label={`Hapus tagihan ${bill.name}`}
                    className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
