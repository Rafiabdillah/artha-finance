import React from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type {
  Account,
  CategorizationRule,
  Category,
  Transaction,
  TransactionSplit,
  TransactionType,
} from '../types/finance';
import { detectCategoryFromRules, type AddTransactionInput } from '../utils/finance';
import { useHaptic } from '../hooks/useHaptic';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  rules?: CategorizationRule[];
  editingTx: Transaction | null;
  prefillTx?: AddTransactionInput | null;
  defaultDate: string;
  onSubmit: (input: AddTransactionInput, editingId?: string) => string | null;
}

const PRESET_AMOUNTS = [25000, 50000, 100000, 250000, 500000];

export function TransactionModal({
  isOpen,
  onClose,
  accounts,
  categories,
  rules = [],
  editingTx,
  prefillTx = null,
  defaultDate,
  onSubmit,
}: TransactionModalProps) {
  const { trigger } = useHaptic();
  const [type, setType] = React.useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = React.useState('');
  const [date, setDate] = React.useState(defaultDate);
  const [categoryId, setCategoryId] = React.useState('');
  const [categoryTouched, setCategoryTouched] = React.useState(false);
  const [accountId, setAccountId] = React.useState('');
  const [toAccountId, setToAccountId] = React.useState('');
  const [merchant, setMerchant] = React.useState('');
  const [note, setNote] = React.useState('');
  const [tagsStr, setTagsStr] = React.useState('');
  const [useSplit, setUseSplit] = React.useState(false);
  const [splits, setSplits] = React.useState<TransactionSplit[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  const filteredCategories = React.useMemo(
    () => categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense')),
    [categories, type]
  );

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  React.useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const source = editingTx ?? prefillTx;
    if (source) {
      setType(source.type);
      setAmountStr(String(source.amount));
      setDate(editingTx ? source.date : defaultDate);
      setCategoryId(source.categoryId);
      setCategoryTouched(true);
      setAccountId(source.accountId);
      setToAccountId(source.toAccountId ?? accounts[1]?.id ?? accounts[0]?.id ?? '');
      setMerchant(source.merchant);
      setNote(source.note);
      setTagsStr((source.tags ?? []).join(', '));
      if (source.splits && source.splits.length > 0) {
        setUseSplit(true);
        setSplits(source.splits);
      } else {
        setUseSplit(false);
        setSplits([]);
      }
    } else {
      setType('expense');
      setAmountStr('');
      setDate(defaultDate);
      const firstExpCat = categories.find((c) => c.type === 'expense')?.id ?? '';
      setCategoryId(firstExpCat);
      setCategoryTouched(false);
      setAccountId(accounts[0]?.id ?? '');
      setToAccountId(accounts[1]?.id ?? accounts[0]?.id ?? '');
      setMerchant('');
      setNote('');
      setTagsStr('');
      setUseSplit(false);
      setSplits([]);
    }
  // Reference updates must not erase a transaction draft that is already being edited.
  }, [isOpen, editingTx, prefillTx, defaultDate]);

  const handleTypeChange = (nextType: TransactionType) => {
    trigger('selection');
    setType(nextType);
    setError(null);
    if (nextType === 'transfer') {
      setUseSplit(false);
      setSplits([]);
    } else {
      const firstCat = categories.find((c) => c.type === nextType)?.id ?? '';
      if (!categories.some((c) => c.id === categoryId && c.type === nextType)) {
        setCategoryId(firstCat);
      }
    }
  };

  const toggleSplitMode = (enabled: boolean) => {
    trigger('light');
    setUseSplit(enabled);
    if (enabled && splits.length === 0) {
      const total = Number(amountStr) || 0;
      const cat1 = filteredCategories[0]?.id ?? categoryId;
      const cat2 = filteredCategories[1]?.id ?? cat1;
      const half = Math.floor(total / 2);
      setSplits([
        { categoryId: cat1, amount: half },
        { categoryId: cat2, amount: total - half },
      ]);
    }
  };

  if (!isOpen) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr.replace(/[^0-9.]/g, ''));
    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const validationErr = onSubmit(
      {
        type,
        amount: numericAmount,
        date,
        categoryId: type === 'transfer' ? 'cat_transfer' : categoryId,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : undefined,
        merchant,
        note,
        tags,
        splits: useSplit && type !== 'transfer' ? splits : undefined,
      },
      editingTx?.id
    );
    if (validationErr) {
      trigger('error');
      setError(validationErr);
    } else {
      trigger('success');
      onClose();
    }
  };

  const handleMerchantChange = (value: string) => {
    setMerchant(value);
    if (!editingTx && !categoryTouched && !useSplit && type !== 'transfer' && rules.length > 0) {
      const matched = detectCategoryFromRules(value, type, rules, '');
      if (matched && filteredCategories.some((c) => c.id === matched)) {
        setCategoryId(matched);
      }
    }
  };

  const targetAmountNum = Math.round(Number(amountStr.replace(/[^0-9.]/g, '')) || 0);
  const splitSum = splits.reduce((sum, s) => sum + Math.round(Number(s.amount) || 0), 0);
  const splitDiff = targetAmountNum - splitSum;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="ios-modal-surface max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] border border-black/[0.08] pb-[env(safe-area-inset-bottom)] shadow-2xl dark:border-white/[0.12] sm:rounded-[22px]">
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
          <h2 id="tx-modal-title" className="font-display text-[17px] font-bold text-slate-900 dark:text-white">
            {editingTx ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button
            type="button"
            onClick={() => {
              trigger('light');
              onClose();
            }}
            aria-label="Tutup modal transaksi"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 transition-colors hover:bg-black/[0.09] hover:text-slate-900 dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 p-6">
          {/* iOS Segmented Control */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/[0.05] p-1 dark:bg-[#2C2C2E]" role="group" aria-label="Jenis Transaksi">
            {(
              [
                { id: 'expense', label: 'Pengeluaran' },
                { id: 'income', label: 'Pemasukan' },
                { id: 'transfer', label: 'Transfer' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleTypeChange(opt.id)}
                className={`min-h-[36px] rounded-[9px] py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                  type === opt.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1C1C1E] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Nominal (Basis IDR)
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm font-medium text-slate-400">
                Rp
              </span>
              <input
                id="tx-amount"
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="150000"
                required
                className="ios-input w-full py-3 pl-10 pr-4 font-mono-num text-lg font-bold text-slate-900 dark:text-white"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    trigger('selection');
                    setAmountStr(String((Number(amountStr) || 0) + preset));
                  }}
                  className="rounded-full bg-black/[0.04] px-3 py-1.5 font-mono-num text-xs font-medium text-slate-700 transition-colors hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.14] whitespace-nowrap"
                >
                  +{(preset / 1000).toLocaleString('id-ID')}rb
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-merchant" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Keterangan / Merchant
              </label>
              <input
                id="tx-merchant"
                type="text"
                value={merchant}
                onChange={(e) => handleMerchantChange(e.target.value)}
                placeholder={type === 'transfer' ? 'Top Up E-Wallet' : 'Makan Siang / Gaji'}
                required
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-account" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                {type === 'transfer' ? 'Dari Rekening' : type === 'income' ? 'Masuk ke Rekening' : 'Sumber Dana'}
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label htmlFor="tx-to-account" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Ke Rekening Tujuan
                </label>
                <select
                  id="tx-to-account"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : !useSplit ? (
              <div>
                <label htmlFor="tx-category" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                  Kategori
                </label>
                <select
                  id="tx-category"
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setCategoryTouched(true);
                  }}
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
                >
                  {filteredCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-end pb-2.5 text-xs font-semibold text-emerald-700 dark:text-[#30D158]">
                Mode Pecah Kategori Aktif ({splits.length} bagian)
              </div>
            )}
          </div>

          {/* Split Transaction Toggle & Editor */}
          {type !== 'transfer' && (
            <div className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.04]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={useSplit}
                  onClick={() => toggleSplitMode(!useSplit)}
                  className="flex flex-1 items-center justify-between gap-3 text-left text-xs font-medium text-slate-700 dark:text-zinc-200"
                >
                  <span>Pecah ke beberapa kategori (Split Transaction)</span>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      useSplit ? 'bg-emerald-600 dark:bg-[#30D158]' : 'bg-black/15 dark:bg-zinc-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                        useSplit ? 'translate-x-5.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              </div>

              {useSplit && (
                <div className="mt-3 space-y-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`font-mono-num text-[11px] font-semibold ${
                        splitDiff === 0 && targetAmountNum > 0
                          ? 'text-emerald-700 dark:text-[#30D158]'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {splitDiff === 0 && targetAmountNum > 0
                        ? 'Total pecahan sesuai ✓'
                        : splitDiff > 0
                        ? `Sisa belum teralokasi: Rp ${splitDiff.toLocaleString('id-ID')}`
                        : `Melebihi nominal: Rp ${Math.abs(splitDiff).toLocaleString('id-ID')}`}
                    </span>
                    <div className="flex items-center gap-2">
                      {splitDiff !== 0 && splits.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            trigger('light');
                            setSplits((prev) =>
                              prev.map((item, idx) =>
                                idx === prev.length - 1
                                  ? { ...item, amount: Math.max(1, item.amount + splitDiff) }
                                  : item
                              )
                            );
                          }}
                          className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-black/[0.1] dark:bg-white/[0.08] dark:text-zinc-200"
                        >
                          Samakan Sisa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          trigger('light');
                          setSplits((prev) => [
                            ...prev,
                            { categoryId: filteredCategories[0]?.id ?? '', amount: Math.max(0, splitDiff) },
                          ]);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-[#30D158]"
                      >
                        <Plus className="h-3.5 w-3.5" /> Tambah Baris
                      </button>
                    </div>
                  </div>
                  {splits.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        aria-label={`Kategori pecahan ${idx + 1}`}
                        value={s.categoryId}
                        onChange={(e) =>
                          setSplits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, categoryId: e.target.value } : item
                            )
                          )
                        }
                        className="ios-input flex-1 px-2.5 py-2 text-xs"
                      >
                        {filteredCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        aria-label={`Nominal pecahan ${idx + 1}`}
                        value={s.amount || ''}
                        onChange={(e) =>
                          setSplits((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, amount: Number(e.target.value) || 0 } : item
                            )
                          )
                        }
                        placeholder="Nominal"
                        className="ios-input w-32 px-2.5 py-2 font-mono-num text-xs"
                      />
                      {splits.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            trigger('light');
                            setSplits((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          aria-label={`Hapus pecahan ${idx + 1}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Note & Tags */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-note" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Catatan Tambahan
              </label>
              <input
                id="tx-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Detail transaksi..."
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="tx-tags" className="block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Tag (pisahkan koma)
              </label>
              <input
                id="tx-tags"
                type="text"
                value={tagsStr}
                onChange={(e) => setTagsStr(e.target.value)}
                placeholder="misal: harian, proyek, bali"
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-black/[0.06] pt-4 dark:border-white/[0.09]">
            <button
              type="button"
              onClick={() => {
                trigger('light');
                onClose();
              }}
              className="min-h-[42px] rounded-full bg-black/[0.05] px-5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.14] whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap"
            >
              {editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
