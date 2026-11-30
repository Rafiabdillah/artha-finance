import React from 'react';
import {
  Check,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  Account,
  AccountType,
  AssetClass,
  CurrencyCode,
  DebtRecord,
  FinanceState,
  InvestmentHolding,
} from '../types/finance';
import {
  computeAccountSummary,
  computePortfolioSummary,
  convertToIDR,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  formatDateShort,
  formatNativeCurrency,
  getDefaultFutureDate,
} from '../utils/finance';

interface AccountsViewProps {
  state: FinanceState;
  onAddAccount: (acc: Omit<Account, 'id'>) => void;
  onUpdateAccount: (id: string, patch: Partial<Account>) => void;
  onDeleteAccount: (id: string) => string | null;
  onReconcileAccount: (id: string, actualBalanceNative: number) => string | null;
  onAddHolding: (h: Omit<InvestmentHolding, 'id'>) => void;
  onUpdateHolding: (id: string, patch: Partial<InvestmentHolding>) => void;
  onDeleteHolding: (id: string) => void;
  onAddDebt: (input: {
    personOrEntity: string;
    type: 'payable' | 'receivable';
    totalAmount: number;
    dueDate: string;
    note: string;
    accountId: string;
  }) => void;
  onUpdateDebt: (id: string, patch: Partial<DebtRecord>) => void;
  onPayDebt: (debtId: string, amount: number, accountId: string) => string | null;
  onDeleteDebt: (debtId: string) => void;
}

const TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Rekening Bank',
  ewallet: 'Dompet Digital',
  cash: 'Uang Tunai',
  investment: 'Investasi & Aset',
  credit: 'Kartu Kredit',
};

const ASSET_CLASS_COLORS: Record<AssetClass, string> = {
  Saham: '#007AFF',
  Reksadana: '#30D158',
  Emas: '#F59E0B',
  Obligasi: '#6366F1',
  Deposito: '#14B8A6',
  Kripto: '#EC4899',
};

export function AccountsView({
  state,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onReconcileAccount,
  onAddHolding,
  onUpdateHolding,
  onDeleteHolding,
  onAddDebt,
  onUpdateDebt,
  onPayDebt,
  onDeleteDebt,
}: AccountsViewProps) {
  const { currency, privacyMode } = state.settings;
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const summary = computeAccountSummary(state.accounts, state.debts, rates);
  const portfolio = computePortfolioSummary(state.holdings ?? []);

  const [notice, setNotice] = React.useState<string | null>(null);

  // Add/Edit Account state
  const [showAccForm, setShowAccForm] = React.useState(false);
  const [editingAccId, setEditingAccId] = React.useState<string | null>(null);
  const [accName, setAccName] = React.useState('');
  const [accInstitution, setAccInstitution] = React.useState('');
  const [accType, setAccType] = React.useState<AccountType>('bank');
  const [accCurrency, setAccCurrency] = React.useState<CurrencyCode>('IDR');
  const [accBalance, setAccBalance] = React.useState('');
  const [accLimit, setAccLimit] = React.useState('10000000');
  const [accLast4, setAccLast4] = React.useState('');
  const [accIncludeNetWorth, setAccIncludeNetWorth] = React.useState(true);

  // Reconcile state
  const [reconcileId, setReconcileId] = React.useState<string | null>(null);
  const [reconcileVal, setReconcileVal] = React.useState('');

  // Holding form state
  const [showHoldForm, setShowHoldForm] = React.useState(false);
  const [editingHoldFormId, setEditingHoldFormId] = React.useState<string | null>(null);
  const [holdSymbol, setHoldSymbol] = React.useState('');
  const [holdName, setHoldName] = React.useState('');
  const [holdClass, setHoldClass] = React.useState<AssetClass>('Saham');
  const [holdUnits, setHoldUnits] = React.useState('');
  const [holdAvg, setHoldAvg] = React.useState('');
  const [holdCurrent, setHoldCurrent] = React.useState('');
  const [editingHoldingId, setEditingHoldingId] = React.useState<string | null>(null);
  const [editingHoldingPrice, setEditingHoldingPrice] = React.useState('');

  // Debt form state
  const [showDebtForm, setShowDebtForm] = React.useState(false);
  const [editingDebtId, setEditingDebtId] = React.useState<string | null>(null);
  const [debtPerson, setDebtPerson] = React.useState('');
  const [debtType, setDebtType] = React.useState<'payable' | 'receivable'>('payable');
  const [debtTotal, setDebtTotal] = React.useState('');
  const [debtDueDate, setDebtDueDate] = React.useState(() => getDefaultFutureDate(3));
  const [debtNote, setDebtNote] = React.useState('');

  const [payingDebtId, setPayingDebtId] = React.useState<string | null>(null);
  const [payAmount, setPayAmount] = React.useState('');
  const [payAccountId, setPayAccountId] = React.useState(state.accounts[0]?.id ?? '');
  const [payError, setPayError] = React.useState<string | null>(null);

  const openEditAccount = (acc: Account) => {
    setEditingAccId(acc.id);
    setAccName(acc.name);
    setAccInstitution(acc.institution);
    setAccType(acc.type);
    setAccCurrency(acc.currency ?? 'IDR');
    setAccBalance(String(acc.balance));
    setAccLimit(String(acc.limit ?? 10000000));
    setAccLast4(acc.accountNumberLast4 ?? '');
    setAccIncludeNetWorth(acc.includeInNetWorth);
    setShowAccForm(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = Number(accBalance);
    if (!accName.trim() || !Number.isFinite(bal)) return;
    const cleanLast4 = accLast4.replace(/\D/g, '').slice(0, 4);
    const parsedLimit = accType === 'credit' ? Math.max(100000, Math.round(Number(accLimit) || 10000000)) : undefined;

    if (editingAccId) {
      onUpdateAccount(editingAccId, {
        name: accName.trim(),
        institution: accInstitution.trim() || TYPE_LABELS[accType],
        type: accType,
        currency: accCurrency,
        limit: parsedLimit,
        accountNumberLast4: cleanLast4 || undefined,
        includeInNetWorth: accIncludeNetWorth,
      });
      setEditingAccId(null);
      setNotice('Informasi rekening diperbarui.');
    } else {
      onAddAccount({
        name: accName.trim(),
        institution: accInstitution.trim() || TYPE_LABELS[accType],
        type: accType,
        currency: accCurrency,
        balance: accType === 'credit' && bal > 0 ? -bal : bal,
        limit: parsedLimit,
        accountNumberLast4: cleanLast4 || undefined,
        color: '#059669',
        includeInNetWorth: accIncludeNetWorth,
      });
      setNotice('Rekening baru berhasil ditambahkan.');
    }

    setAccName('');
    setAccInstitution('');
    setAccBalance('');
    setAccLast4('');
    setAccIncludeNetWorth(true);
    setShowAccForm(false);
  };

  const handleReconcileSubmit = (e: React.FormEvent, accId: string) => {
    e.preventDefault();
    const val = Number(reconcileVal);
    const err = onReconcileAccount(accId, val);
    if (err) {
      setNotice(err);
    } else {
      setReconcileId(null);
      setNotice('Saldo rekening berhasil direkonsiliasi.');
    }
  };

  const openEditHolding = (h: InvestmentHolding) => {
    setEditingHoldFormId(h.id);
    setHoldSymbol(h.symbol);
    setHoldName(h.name);
    setHoldClass(h.assetClass);
    setHoldUnits(String(h.units));
    setHoldAvg(String(h.avgBuyPrice));
    setHoldCurrent(String(h.currentPrice));
    setShowHoldForm(true);
  };

  const handleSaveHolding = (e: React.FormEvent) => {
    e.preventDefault();
    const units = Number(holdUnits);
    const avg = Number(holdAvg);
    const cur = Number(holdCurrent);
    if (!holdSymbol.trim() || !holdName.trim() || units <= 0 || avg <= 0 || cur <= 0) return;

    if (editingHoldFormId) {
      onUpdateHolding(editingHoldFormId, {
        symbol: holdSymbol.trim().toUpperCase(),
        name: holdName.trim(),
        assetClass: holdClass,
        units,
        avgBuyPrice: avg,
        currentPrice: cur,
      });
      setEditingHoldFormId(null);
      setNotice(`Instrumen ${holdSymbol.trim().toUpperCase()} diperbarui.`);
    } else {
      const investAccId =
        state.accounts.find((a) => a.type === 'investment')?.id ?? state.accounts[0]?.id ?? '';
      onAddHolding({
        accountId: investAccId,
        symbol: holdSymbol.trim().toUpperCase(),
        name: holdName.trim(),
        assetClass: holdClass,
        units,
        avgBuyPrice: avg,
        currentPrice: cur,
      });
      setNotice(`Instrumen ${holdSymbol.trim().toUpperCase()} ditambahkan.`);
    }
    setHoldSymbol('');
    setHoldName('');
    setHoldUnits('');
    setHoldAvg('');
    setHoldCurrent('');
    setShowHoldForm(false);
  };

  const openEditDebt = (d: DebtRecord) => {
    setEditingDebtId(d.id);
    setDebtPerson(d.personOrEntity);
    setDebtType(d.type);
    setDebtTotal(String(d.totalAmount));
    setDebtDueDate(d.dueDate);
    setDebtNote(d.note);
    setShowDebtForm(true);
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const tot = Number(debtTotal);
    if (!debtPerson.trim() || !Number.isFinite(tot) || tot <= 0) return;

    if (editingDebtId) {
      onUpdateDebt(editingDebtId, {
        personOrEntity: debtPerson.trim(),
        type: debtType,
        totalAmount: Math.round(tot),
        dueDate: debtDueDate,
        note: debtNote.trim(),
      });
      setEditingDebtId(null);
      setNotice('Catatan utang/piutang diperbarui.');
    } else {
      onAddDebt({
        personOrEntity: debtPerson.trim(),
        type: debtType,
        totalAmount: Math.round(tot),
        dueDate: debtDueDate,
        note: debtNote.trim(),
        accountId: state.accounts[0]?.id ?? '',
      });
      setNotice('Catatan utang/piutang ditambahkan.');
    }
    setDebtPerson('');
    setDebtTotal('');
    setDebtNote('');
    setShowDebtForm(false);
  };

  const handleDebtPaymentSubmit = (e: React.FormEvent, debtId: string) => {
    e.preventDefault();
    const err = onPayDebt(debtId, Number(payAmount), payAccountId);
    if (err) {
      setPayError(err);
    } else {
      setPayError(null);
      setPayingDebtId(null);
      setPayAmount('');
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-500/10 px-5 py-3 text-xs font-semibold text-emerald-700 dark:bg-[#30D158]/15 dark:text-[#30D158]"
        >
          {notice}
        </div>
      )}

      {/* Wealth Summary Strip */}
      <section data-tour="accounts-wealth" aria-label="Ringkasan Saldo Dompet dan Kewajiban" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Kas Likuid (Multi-Kurs)
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            {formatCurrency(summary.liquidCash, currency, privacyMode, false, rates)}
          </p>
        </div>
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Portofolio Investasi
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-[#007AFF] dark:text-[#0A84FF]">
            {formatCurrency(summary.investments, currency, privacyMode, false, rates)}
          </p>
        </div>
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Total Kewajiban & Utang
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-[#FF3B30] dark:text-[#FF453A]">
            {formatCurrency(summary.liabilities, currency, privacyMode, false, rates)}
          </p>
        </div>
        <div className="ios-card p-5">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
            Utilisasi Kartu Kredit
          </span>
          <p className="mt-1.5 font-mono-num text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            {summary.creditUtilizationPct}%
          </p>
        </div>
      </section>

      {/* Accounts Section */}
      <section className="ios-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Daftar Rekening, Dompet & Multi-Kurs
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Mendukung saldo IDR, USD, SGD, rekonsiliasi saldo aktual, serta penyuntingan rekening
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingAccId(null);
              setAccName('');
              setAccInstitution('');
              setAccBalance('');
              setAccLast4('');
              setAccLimit('10000000');
              setAccIncludeNetWorth(true);
              setShowAccForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Rekening</span>
          </button>
        </div>

        {showAccForm && (
          <form
            onSubmit={handleSaveAccount}
            className="space-y-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02]"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
              <input
                type="text"
                required
                aria-label="Nama rekening"
                placeholder="Nama Rekening (misal: Wise USD)"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                aria-label="Nama institusi"
                placeholder="Institusi (opsional)"
                value={accInstitution}
                onChange={(e) => setAccInstitution(e.target.value)}
                className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              />
              <select
                aria-label="Tipe rekening"
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
                className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="bank">Rekening Bank</option>
                <option value="ewallet">Dompet Digital</option>
                <option value="cash">Uang Tunai</option>
                <option value="investment">Investasi</option>
                <option value="credit">Kartu Kredit</option>
              </select>
              <select
                aria-label="Mata uang rekening"
                value={accCurrency}
                onChange={(e) => setAccCurrency(e.target.value as CurrencyCode)}
                className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
              >
                <option value="IDR">IDR (Rp)</option>
                <option value="USD">USD ($)</option>
                <option value="SGD">SGD (S$)</option>
              </select>
              <input
                type="number"
                required
                disabled={Boolean(editingAccId)}
                aria-label="Saldo awal"
                placeholder="Saldo Awal"
                value={accBalance}
                onChange={(e) => setAccBalance(e.target.value)}
                className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 disabled:opacity-50 dark:text-white"
              />
              <input
                type="text"
                maxLength={4}
                aria-label="4 digit terakhir nomor rekening"
                placeholder="4 Digit Terakhir"
                value={accLast4}
                onChange={(e) => setAccLast4(e.target.value)}
                className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                {accType === 'credit' && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="acc-limit-input" className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                      Limit Kredit ({accCurrency}):
                    </label>
                    <input
                      id="acc-limit-input"
                      type="number"
                      min="1"
                      value={accLimit}
                      onChange={(e) => setAccLimit(e.target.value)}
                      className="ios-input w-36 px-3 py-1.5 font-mono-num text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                )}

                <button
                  type="button"
                  role="switch"
                  aria-checked={accIncludeNetWorth}
                  onClick={() => setAccIncludeNetWorth((v) => !v)}
                  className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      accIncludeNetWorth ? 'bg-emerald-600 dark:bg-[#30D158]' : 'bg-black/15 dark:bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        accIncludeNetWorth ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                  <span>Hitung dalam Kekayaan Bersih</span>
                </button>
              </div>

              <button
                type="submit"
                className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap transition-colors"
              >
                {editingAccId ? 'Perbarui Rekening' : 'Simpan Rekening'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {state.accounts.map((acc) => {
            const nativeCur = acc.currency ?? 'IDR';
            const idrEquiv = convertToIDR(acc.balance, nativeCur, rates);
            const isForeign = nativeCur !== 'IDR';
            const creditUsed = acc.type === 'credit' && acc.balance < 0 ? Math.abs(acc.balance) : 0;
            const creditPct =
              acc.type === 'credit' && acc.limit && acc.limit > 0
                ? Math.min(100, Math.round((creditUsed / acc.limit) * 100))
                : 0;

            return (
              <div key={acc.id} className="px-6 py-4 space-y-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/[0.04] dark:bg-[#2C2C2E]">
                      {acc.type === 'credit' ? (
                        <CreditCard className="h-4 w-4 text-[#FF3B30] dark:text-[#FF453A]" />
                      ) : acc.type === 'investment' ? (
                        <TrendingUp className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF]" />
                      ) : acc.type === 'bank' ? (
                        <Landmark className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF]" />
                      ) : (
                        <Wallet className="h-4 w-4 text-emerald-600 dark:text-[#30D158]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {acc.name}
                        {!acc.includeInNetWorth && (
                          <span className="ml-2 text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                            (Di luar Net Worth)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        {TYPE_LABELS[acc.type]} · {acc.institution} · {nativeCur}
                        {acc.accountNumberLast4 ? ` · •••• ${acc.accountNumberLast4}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <p
                        className={`font-mono-num text-[15px] font-bold ${
                          acc.balance < 0
                            ? 'text-[#FF3B30] dark:text-[#FF453A]'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isForeign
                          ? formatNativeCurrency(acc.balance, nativeCur, privacyMode)
                          : formatCurrency(acc.balance, currency, privacyMode, false, rates)}
                      </p>
                      {isForeign && (
                        <p className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                          ≈ {formatCurrency(idrEquiv, currency, privacyMode, false, rates)}
                        </p>
                      )}
                      {acc.limit && (
                        <p className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                          Limit {formatNativeCurrency(acc.limit, nativeCur, privacyMode)} ({creditPct}%)
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setReconcileId(reconcileId === acc.id ? null : acc.id);
                          setReconcileVal(String(acc.balance));
                        }}
                        aria-label={`Sesuaikan saldo ${acc.name}`}
                        title="Sesuaikan Saldo (Rekonsiliasi)"
                        className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                      >
                        <Scale className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        aria-label={`Ubah rekening ${acc.name}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const err = onDeleteAccount(acc.id);
                          if (err) setNotice(err);
                          else setNotice(`Rekening ${acc.name} dihapus.`);
                        }}
                        aria-label={`Hapus rekening ${acc.name}`}
                        className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {acc.type === 'credit' && acc.limit && acc.limit > 0 && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        creditPct >= 70 ? 'bg-[#FF3B30] dark:bg-[#FF453A]' : 'bg-[#007AFF] dark:bg-[#0A84FF]'
                      }`}
                      style={{ width: `${creditPct}%` }}
                    />
                  </div>
                )}

                {reconcileId === acc.id && (
                  <form
                    onSubmit={(e) => handleReconcileSubmit(e, acc.id)}
                    className="flex flex-wrap items-center gap-3 rounded-xl bg-black/[0.03] px-4 py-3 dark:bg-[#2C2C2E]/70"
                  >
                    <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                      Saldo Aktual ({nativeCur}):
                    </span>
                    <input
                      type="number"
                      step="any"
                      required
                      aria-label={`Saldo aktual ${acc.name}`}
                      value={reconcileVal}
                      onChange={(e) => setReconcileVal(e.target.value)}
                      className="ios-input w-40 px-3 py-1.5 font-mono-num text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
                    >
                      Sesuaikan Saldo
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Detailed Investment Holdings Section */}
      <section className="ios-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Rincian Portofolio Investasi & Imbal Hasil
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Nilai Pasar{' '}
              <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                {formatCurrency(portfolio.totalMarketValue, currency, privacyMode, false, rates)}
              </span>{' '}
              · Modal{' '}
              <span className="font-mono-num">
                {formatCurrency(portfolio.totalCostBasis, currency, privacyMode, false, rates)}
              </span>{' '}
              · Imbal Hasil{' '}
              <span
                className={`font-mono-num font-semibold ${
                  portfolio.unrealizedPnL >= 0
                    ? 'text-emerald-600 dark:text-[#30D158]'
                    : 'text-[#FF3B30] dark:text-[#FF453A]'
                }`}
              >
                {portfolio.unrealizedPnL >= 0 ? '+' : ''}
                {formatCurrency(portfolio.unrealizedPnL, currency, privacyMode, false, rates)} ({portfolio.returnPct}%)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingHoldFormId(null);
              setHoldSymbol('');
              setHoldName('');
              setHoldUnits('');
              setHoldAvg('');
              setHoldCurrent('');
              setShowHoldForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Aset</span>
          </button>
        </div>

        {/* Asset Class Allocation Bar */}
        {portfolio.byClass.length > 0 && (
          <div className="border-b border-black/[0.06] px-6 py-3.5 dark:border-white/[0.08]">
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
              {portfolio.byClass.map((item) => (
                <div
                  key={item.assetClass}
                  style={{
                    width: `${item.pct}%`,
                    backgroundColor: ASSET_CLASS_COLORS[item.assetClass] ?? '#007AFF',
                  }}
                  title={`${item.assetClass} ${item.pct}%`}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-zinc-300">
              {portfolio.byClass.map((item) => (
                <span key={item.assetClass} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: ASSET_CLASS_COLORS[item.assetClass] ?? '#007AFF' }}
                    aria-hidden="true"
                  />
                  <span className="font-medium">{item.assetClass}</span>
                  <span className="font-mono-num text-slate-500 dark:text-zinc-400">
                    {item.pct}%
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {showHoldForm && (
          <form
            onSubmit={handleSaveHolding}
            className="grid grid-cols-1 gap-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-7"
          >
            <input
              type="text"
              required
              aria-label="Kode ticker atau simbol"
              placeholder="Simbol (BBCA)"
              value={holdSymbol}
              onChange={(e) => setHoldSymbol(e.target.value)}
              className="ios-input px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              required
              aria-label="Nama instrumen investasi"
              placeholder="Nama Instrumen"
              value={holdName}
              onChange={(e) => setHoldName(e.target.value)}
              className="ios-input px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
            <select
              aria-label="Kelas aset"
              value={holdClass}
              onChange={(e) => setHoldClass(e.target.value as AssetClass)}
              className="ios-input px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="Saham">Saham</option>
              <option value="Reksadana">Reksadana</option>
              <option value="Emas">Emas</option>
              <option value="Obligasi">Obligasi</option>
              <option value="Deposito">Deposito</option>
              <option value="Kripto">Kripto</option>
            </select>
            <input
              type="number"
              step="any"
              required
              aria-label="Jumlah unit atau lembar"
              placeholder="Unit / Gram"
              value={holdUnits}
              onChange={(e) => setHoldUnits(e.target.value)}
              className="ios-input px-3 py-2 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              step="any"
              required
              aria-label="Harga beli rata-rata"
              placeholder="Harga Beli"
              value={holdAvg}
              onChange={(e) => setHoldAvg(e.target.value)}
              className="ios-input px-3 py-2 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              step="any"
              required
              aria-label="Harga pasar saat ini"
              placeholder="Harga Kini"
              value={holdCurrent}
              onChange={(e) => setHoldCurrent(e.target.value)}
              className="ios-input px-3 py-2 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
            >
              {editingHoldFormId ? 'Perbarui' : 'Simpan'}
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-black/[0.06] bg-black/[0.02] font-semibold text-slate-500 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400">
                <th className="px-6 py-3">Instrumen</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3 text-right">Unit</th>
                <th className="px-4 py-3 text-right">Harga Beli</th>
                <th className="px-4 py-3 text-right">Harga Pasar</th>
                <th className="px-4 py-3 text-right">Nilai & Gain/Loss</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {(state.holdings ?? []).map((h) => {
                const cost = h.units * h.avgBuyPrice;
                const val = h.units * h.currentPrice;
                const pnl = val - cost;
                const pnlPct = cost > 0 ? Math.round((pnl / cost) * 1000) / 10 : 0;
                const isEditingPrice = editingHoldingId === h.id;

                return (
                  <tr key={h.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{h.symbol}</p>
                      <p className="text-slate-500 dark:text-zinc-400">{h.name}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-zinc-300">{h.assetClass}</td>
                    <td className="px-4 py-3.5 text-right font-mono-num text-slate-700 dark:text-zinc-300">
                      {h.units.toLocaleString('id-ID')}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-num text-slate-700 dark:text-zinc-300">
                      {formatCurrency(h.avgBuyPrice, currency, privacyMode, false, rates)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-num">
                      {isEditingPrice ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            aria-label={`Update harga pasar ${h.symbol}`}
                            value={editingHoldingPrice}
                            onChange={(e) => setEditingHoldingPrice(e.target.value)}
                            className="ios-input w-24 px-2 py-1 text-right text-xs text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const p = Number(editingHoldingPrice);
                              if (p > 0) onUpdateHolding(h.id, { currentPrice: p });
                              setEditingHoldingId(null);
                            }}
                            aria-label={`Simpan harga ${h.symbol}`}
                            className="rounded-full bg-emerald-600 p-1.5 text-white dark:bg-[#30D158] dark:text-black"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHoldingId(h.id);
                            setEditingHoldingPrice(String(h.currentPrice));
                          }}
                          className="text-[#007AFF] underline decoration-dotted underline-offset-4 hover:opacity-80 dark:text-[#0A84FF]"
                        >
                          {formatCurrency(h.currentPrice, currency, privacyMode, false, rates)}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono-num">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(val, currency, privacyMode, false, rates)}
                      </p>
                      <p
                        className={
                          pnl >= 0
                            ? 'text-emerald-600 dark:text-[#30D158]'
                            : 'text-[#FF3B30] dark:text-[#FF453A]'
                        }
                      >
                        {pnl >= 0 ? '+' : ''}
                        {formatCurrency(pnl, currency, privacyMode, true, rates)} ({pnlPct}%)
                      </p>
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditHolding(h)}
                          aria-label={`Ubah instrumen ${h.symbol}`}
                          className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHolding(h.id)}
                          aria-label={`Hapus instrumen ${h.symbol}`}
                          className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Debts & Receivables Section */}
      <section className="ios-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.08]">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Catatan Utang & Piutang
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Pantau cicilan berjalan dan dana yang dipinjamkan / klaim reimburse
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingDebtId(null);
              setDebtPerson('');
              setDebtTotal('');
              setDebtDueDate(getDefaultFutureDate(3));
              setDebtNote('');
              setShowDebtForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Catat Utang/Piutang</span>
          </button>
        </div>

        {showDebtForm && (
          <form
            onSubmit={handleSaveDebt}
            className="grid grid-cols-1 gap-3 border-b border-black/[0.06] bg-black/[0.02] p-6 dark:border-white/[0.08] dark:bg-white/[0.02] sm:grid-cols-6"
          >
            <input
              type="text"
              required
              aria-label="Nama pihak atau cicilan"
              placeholder="Pihak / Keterangan"
              value={debtPerson}
              onChange={(e) => setDebtPerson(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            />
            <select
              aria-label="Jenis utang atau piutang"
              value={debtType}
              onChange={(e) => setDebtType(e.target.value as 'payable' | 'receivable')}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="payable">Utang / Cicilan Saya</option>
              <option value="receivable">Piutang / Reimburse</option>
            </select>
            <input
              type="number"
              required
              min="1"
              aria-label="Total nominal"
              placeholder="Total (IDR)"
              value={debtTotal}
              onChange={(e) => setDebtTotal(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="date"
              required
              aria-label="Tanggal jatuh tempo"
              value={debtDueDate}
              onChange={(e) => setDebtDueDate(e.target.value)}
              className="ios-input px-3.5 py-2.5 font-mono-num text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              aria-label="Catatan utang atau piutang"
              placeholder="Catatan / tenor (opsional)"
              value={debtNote}
              onChange={(e) => setDebtNote(e.target.value)}
              className="ios-input px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap transition-colors"
            >
              {editingDebtId ? 'Perbarui' : 'Simpan Catatan'}
            </button>
          </form>
        )}

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {state.debts.map((debt) => {
            const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
            const pct = Math.min(100, Math.round((debt.paidAmount / debt.totalAmount) * 100));
            const isPaid = remaining === 0;

            return (
              <div key={debt.id} className="px-6 py-4 space-y-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {debt.personOrEntity}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                      <span
                        className={
                          debt.type === 'payable'
                            ? 'font-medium text-[#FF3B30] dark:text-[#FF453A]'
                            : 'font-medium text-emerald-600 dark:text-[#30D158]'
                        }
                      >
                        {debt.type === 'payable' ? 'Kewajiban / Utang' : 'Piutang / Klaim'}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>Jatuh tempo {formatDateShort(debt.dueDate)}</span>
                      {debt.note ? ` · ${debt.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="mr-2 text-right">
                      <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                        Sisa {formatCurrency(remaining, currency, privacyMode, false, rates)}
                      </p>
                      <p className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">
                        Lunas {pct}% dari {formatCurrency(debt.totalAmount, currency, privacyMode, false, rates)}
                      </p>
                    </div>
                    {!isPaid && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingDebtId(payingDebtId === debt.id ? null : debt.id);
                          setPayAmount(String(remaining));
                          setPayError(null);
                        }}
                        className="rounded-full bg-black/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] whitespace-nowrap transition-colors"
                      >
                        {debt.type === 'payable' ? 'Bayar Cicilan' : 'Terima Pelunasan'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditDebt(debt)}
                      aria-label={`Ubah catatan ${debt.personOrEntity}`}
                      className="rounded-full p-2 text-slate-400 hover:bg-black/[0.06] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(debt.id)}
                      aria-label={`Hapus catatan ${debt.personOrEntity}`}
                      className="rounded-full p-2 text-slate-400 hover:bg-red-500/10 hover:text-[#FF3B30] dark:text-zinc-400 dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      debt.type === 'payable'
                        ? 'bg-[#007AFF] dark:bg-[#0A84FF]'
                        : 'bg-emerald-600 dark:bg-[#30D158]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {payingDebtId === debt.id && (
                  <form
                    onSubmit={(e) => handleDebtPaymentSubmit(e, debt.id)}
                    className="flex flex-wrap items-center gap-3 rounded-xl bg-black/[0.03] px-4 py-3 dark:bg-[#2C2C2E]/70"
                  >
                    {payError && (
                      <span role="alert" className="w-full text-xs font-medium text-[#FF3B30] dark:text-[#FF453A]">
                        {payError}
                      </span>
                    )}
                    <input
                      type="number"
                      min="1"
                      max={remaining}
                      required
                      aria-label="Nominal pembayaran"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="ios-input w-40 px-3 py-1.5 font-mono-num text-xs text-slate-900 dark:text-white"
                    />
                    <select
                      aria-label="Pilih rekening pembayaran"
                      value={payAccountId}
                      onChange={(e) => setPayAccountId(e.target.value)}
                      className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      {state.accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
                    >
                      Konfirmasi
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
