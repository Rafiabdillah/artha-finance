import React from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Copy,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FinanceState, Transaction, TransactionFilter } from '../types/finance';
import {
  DEFAULT_EXCHANGE_RATES,
  exportTransactionsToCSV,
  filterTransactions,
  formatCurrency,
  formatCycleRangeLabel,
  formatDateShort,
  formatMonthLabel,
  getAllTransactionTags,
  normalizePayCycle,
  type ParsedCsvRow,
} from '../utils/finance';
import { ImportCsvModal } from './ImportCsvModal';

interface TransactionsViewProps {
  state: FinanceState;
  activeMonth: string;
  onEditTx: (tx: Transaction) => void;
  onDuplicateTx: (tx: Transaction) => void;
  onDeleteTx: (txId: string) => void;
  onBulkDeleteTx: (txIds: string[]) => void;
  onOpenNewTx: () => void;
  onImportCsv: (rows: ParsedCsvRow[], skipDuplicates: boolean) => number;
}

const TRANSACTIONS_PER_PAGE = 50;
const DESKTOP_QUERY = '(min-width: 768px)';

function subscribeToViewport(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function TransactionsView({
  state,
  activeMonth,
  onEditTx,
  onDuplicateTx,
  onDeleteTx,
  onBulkDeleteTx,
  onOpenNewTx,
  onImportCsv,
}: TransactionsViewProps) {
  const { currency, privacyMode } = state.settings;
  const payCycle = React.useMemo(
    () => normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay),
    [state.settings.payCycle, state.settings.cycleStartDay],
  );
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const [importOpen, setImportOpen] = React.useState(false);
  const [importNotice, setImportNotice] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [page, setPage] = React.useState(1);
  const isDesktop = React.useSyncExternalStore(
    subscribeToViewport,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );

  const [filter, setFilter] = React.useState<TransactionFilter>({
    search: '',
    type: 'all',
    categoryId: 'all',
    accountId: 'all',
    monthKey: activeMonth,
    dateFrom: '',
    dateTo: '',
    tag: '',
    sortBy: 'newest',
  });

  React.useEffect(() => {
    setFilter((prev) => ({ ...prev, monthKey: activeMonth, dateFrom: '', dateTo: '' }));
  }, [activeMonth]);

  const catMap = React.useMemo(() => new Map(state.categories.map((c) => [c.id, c])), [state.categories]);
  const accMap = React.useMemo(() => new Map(state.accounts.map((a) => [a.id, a])), [state.accounts]);
  const allTags = React.useMemo(() => getAllTransactionTags(state.transactions), [state.transactions]);
  const transactionMonths = React.useMemo(
    () => Array.from(new Set(state.transactions.map((t) => t.date.slice(0, 7)))).sort((a, b) => b.localeCompare(a)),
    [state.transactions],
  );
  const deferredSearch = React.useDeferredValue(filter.search);
  const effectiveFilter = React.useMemo(
    () => ({ ...filter, search: deferredSearch }),
    [filter.type, filter.categoryId, filter.accountId, filter.monthKey, filter.dateFrom, filter.dateTo, filter.tag, filter.sortBy, deferredSearch],
  );

  const filtered = React.useMemo(
    () => filterTransactions(state.transactions, effectiveFilter, state.categories, payCycle),
    [state.transactions, effectiveFilter, state.categories, payCycle]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / TRANSACTIONS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const visibleTransactions = React.useMemo(
    () => filtered.slice((currentPage - 1) * TRANSACTIONS_PER_PAGE, currentPage * TRANSACTIONS_PER_PAGE),
    [filtered, currentPage],
  );
  const selectedIdSet = React.useMemo(() => new Set(selectedIds), [selectedIds]);

  React.useEffect(() => {
    setPage(1);
  }, [effectiveFilter]);

  React.useEffect(() => {
    const visibleSet = new Set(filtered.map((t) => t.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => visibleSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [filtered]);

  const totals = React.useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') inc += tx.amount;
      if (tx.type === 'expense') exp += tx.amount;
    }
    return { inc, exp };
  }, [filtered]);

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(filtered, state.accounts, state.categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `artha-transaksi-${filter.monthKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setFilter({
      search: '',
      type: 'all',
      categoryId: 'all',
      accountId: 'all',
      monthKey: 'all',
      dateFrom: '',
      dateTo: '',
      tag: '',
      sortBy: 'newest',
    });
  };

  const allSelected = visibleTransactions.length > 0 && visibleTransactions.every((tx) => selectedIdSet.has(tx.id));
  const toggleSelectAll = () => {
    const visibleIds = visibleTransactions.map((tx) => tx.id);
    const visibleIdSet = new Set(visibleIds);
    setSelectedIds((prev) => allSelected
      ? prev.filter((id) => !visibleIdSet.has(id))
      : Array.from(new Set([...prev, ...visibleIds])));
  };
  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      {importNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-3 text-xs font-semibold text-emerald-800 dark:border-[#30D158]/25 dark:bg-[#30D158]/15 dark:text-[#30D158]"
        >
          {importNotice}
        </div>
      )}

      {/* iOS Filter Toolbar */}
      <section data-tour="transactions-toolbar" className="ios-card p-5">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Cari transaksi berdasarkan nama, catatan, tag, atau kategori"
              value={filter.search}
              onChange={(e) => setFilter((f) => ({ ...f, search: e.target.value }))}
              placeholder="Cari merchant, catatan, #tag, atau kategori..."
              className="ios-input w-full py-2.5 pl-10 pr-4 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* iOS Segmented Control */}
            <div className="inline-flex rounded-xl bg-black/[0.05] p-1 dark:bg-[#2C2C2E]" role="group" aria-label="Filter tipe transaksi">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'expense', label: 'Keluar' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'transfer', label: 'Transfer' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter((f) => ({ ...f, type: item.id }))}
                  className={`rounded-[9px] px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                    filter.type === item.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1C1C1E] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Impor CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {/* Secondary Filter Selects */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-black/[0.06] pt-4 dark:border-white/[0.08] sm:grid-cols-3 lg:grid-cols-7">
          <div>
            <label htmlFor="filter-month" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Siklus / Bulan
            </label>
            <select
              id="filter-month"
              value={filter.monthKey}
              onChange={(e) => setFilter((f) => ({ ...f, monthKey: e.target.value, dateFrom: '', dateTo: '' }))}
              className="ios-input mt-1 w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100"
            >
              <option value="all">Semua Periode</option>
              <option value={activeMonth}>{formatCycleRangeLabel(activeMonth, payCycle)}</option>
              {transactionMonths
                .filter((m) => m !== activeMonth)
                .map((m) => (
                  <option key={m} value={m}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-from" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Dari Tanggal
            </label>
            <input
              id="filter-from"
              type="date"
              value={filter.dateFrom ?? ''}
              onChange={(e) => setFilter((f) => ({ ...f, dateFrom: e.target.value }))}
              className="ios-input mt-1 w-full px-2.5 py-2 font-mono-num text-xs text-slate-800 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="filter-to" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Sampai Tanggal
            </label>
            <input
              id="filter-to"
              type="date"
              value={filter.dateTo ?? ''}
              onChange={(e) => setFilter((f) => ({ ...f, dateTo: e.target.value }))}
              className="ios-input mt-1 w-full px-2.5 py-2 font-mono-num text-xs text-slate-800 dark:text-zinc-100"
            />
          </div>

          <div>
            <label htmlFor="filter-account" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Rekening
            </label>
            <select
              id="filter-account"
              value={filter.accountId}
              onChange={(e) => setFilter((f) => ({ ...f, accountId: e.target.value }))}
              className="ios-input mt-1 w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100"
            >
              <option value="all">Semua Rekening</option>
              {state.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Kategori
            </label>
            <select
              id="filter-category"
              value={filter.categoryId}
              onChange={(e) => setFilter((f) => ({ ...f, categoryId: e.target.value }))}
              className="ios-input mt-1 w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100"
            >
              <option value="all">Semua Kategori</option>
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-tag" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Tag
            </label>
            <select
              id="filter-tag"
              value={filter.tag ?? ''}
              onChange={(e) => setFilter((f) => ({ ...f, tag: e.target.value }))}
              className="ios-input mt-1 w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100"
            >
              <option value="">Semua Tag</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Urutkan
            </label>
            <select
              id="filter-sort"
              value={filter.sortBy}
              onChange={(e) =>
                setFilter((f) => ({ ...f, sortBy: e.target.value as TransactionFilter['sortBy'] }))
              }
              className="ios-input mt-1 w-full px-3 py-2 text-xs font-medium text-slate-800 dark:text-zinc-100"
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
              <option value="highest">Nominal Terbesar</option>
              <option value="lowest">Nominal Terkecil</option>
            </select>
          </div>
        </div>
      </section>

      {/* Summary & Bulk Actions Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-slate-500 dark:text-zinc-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Menampilkan <strong className="font-mono-num text-slate-900 dark:text-white">{filtered.length}</strong> transaksi
          </span>
          {filter.tag && (
            <button
              type="button"
              onClick={() => setFilter((f) => ({ ...f, tag: '' }))}
              className="rounded-full bg-[#007AFF]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#007AFF] dark:bg-[#0A84FF]/15 dark:text-[#0A84FF]"
            >
              #{filter.tag} ×
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onBulkDeleteTx(selectedIds);
                setImportNotice(`${selectedIds.length} transaksi terpilih berhasil dihapus.`);
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-red-500/12 px-3 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-500/20 dark:bg-[#FF453A]/15 dark:text-[#FF453A]"
            >
              <Trash2 className="h-3 w-3" />
              <span>Hapus {selectedIds.length} Terpilih</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Total Masuk:{' '}
            <strong className="font-mono-num text-emerald-700 dark:text-[#30D158]">
              +{formatCurrency(totals.inc, currency, privacyMode, false, rates)}
            </strong>
          </span>
          <span>
            Total Keluar:{' '}
            <strong className="font-mono-num text-slate-900 dark:text-white">
              -{formatCurrency(totals.exp, currency, privacyMode, false, rates)}
            </strong>
          </span>
        </div>
      </div>

      {/* Data Table */}
      <section className="ios-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
              Tidak ada transaksi yang sesuai dengan filter saat ini.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[38px] rounded-full bg-black/[0.05] px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200"
              >
                Reset Filter
              </button>
              <button
                type="button"
                onClick={onOpenNewTx}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black"
              >
                <Plus className="h-3.5 w-3.5" />
                Catat Transaksi
              </button>
            </div>
          </div>
        ) : !isDesktop ? (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              <div className="flex items-center justify-between bg-black/[0.02] px-4 py-2.5 text-xs font-semibold text-slate-500 dark:bg-white/[0.02] dark:text-zinc-400">
                <label className="inline-flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua transaksi tampil"
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>Pilih Semua</span>
                </label>
                <span>{visibleTransactions.length} dari {filtered.length} transaksi</span>
              </div>
              {visibleTransactions.map((tx) => {
                const cat = catMap.get(tx.categoryId);
                const acc = accMap.get(tx.accountId);
                const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
                const splitCount = tx.splits?.length ?? 0;
                const isSelected = selectedIdSet.has(tx.id);

                return (
                  <div
                    key={tx.id}
                    className={`px-4 py-3.5 transition-colors ${
                      isSelected ? 'bg-emerald-500/[0.05] dark:bg-[#30D158]/[0.07]' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectOne(tx.id)}
                        aria-label={`Pilih transaksi ${tx.merchant}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-emerald-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {tx.merchant}
                          </p>
                          <span
                            className={`font-mono-num text-sm font-bold whitespace-nowrap shrink-0 ${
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

                        <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                          {tx.type === 'transfer'
                            ? `Transfer (${acc?.name ?? ''} → ${toAcc?.name ?? ''})`
                            : `${splitCount > 1 ? `${splitCount} Kategori` : cat?.name ?? 'Lainnya'} · ${acc?.name ?? '-'}`}{' '}
                          · {formatDateShort(tx.date)}
                        </p>

                        {(tx.note || (tx.tags && tx.tags.length > 0)) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                            {tx.note && <span className="truncate max-w-full">{tx.note}</span>}
                            {tx.tags?.map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setFilter((f) => ({ ...f, tag: f.tag === t ? '' : t }))}
                                className="font-medium text-[#007AFF] dark:text-[#0A84FF]"
                              >
                                #{t}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onDuplicateTx(tx)}
                            aria-label={`Duplikat transaksi ${tx.merchant}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-black/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.08]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>Salin</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTx(tx)}
                            aria-label={`Ubah transaksi ${tx.merchant}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-black/[0.05] dark:text-zinc-300 dark:hover:bg-white/[0.08]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTx(tx.id)}
                            aria-label={`Hapus transaksi ${tx.merchant}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-black/[0.02] text-xs font-semibold text-slate-500 dark:border-white/[0.09] dark:bg-white/[0.02] dark:text-zinc-400">
                    <th className="w-10 px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua transaksi tampil"
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                    </th>
                    <th className="px-4 py-3.5">Tanggal</th>
                    <th className="px-5 py-3.5">Keterangan</th>
                    <th className="px-5 py-3.5">Kategori</th>
                    <th className="px-5 py-3.5">Rekening</th>
                    <th className="px-5 py-3.5 text-right">Nominal</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                  {visibleTransactions.map((tx) => {
                    const cat = catMap.get(tx.categoryId);
                    const acc = accMap.get(tx.accountId);
                    const toAcc = tx.toAccountId ? accMap.get(tx.toAccountId) : undefined;
                    const splitCount = tx.splits?.length ?? 0;
                    const isSelected = selectedIdSet.has(tx.id);

                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] ${
                          isSelected ? 'bg-emerald-500/[0.04] dark:bg-[#30D158]/[0.06]' : ''
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(tx.id)}
                            aria-label={`Pilih transaksi ${tx.merchant}`}
                            className="h-4 w-4 rounded accent-emerald-600"
                          />
                        </td>
                        <td className="px-4 py-3.5 font-mono-num text-xs text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                          {formatDateShort(tx.date)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                tx.type === 'income'
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:bg-[#30D158]/16 dark:text-[#30D158]'
                                  : tx.type === 'transfer'
                                  ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/16 dark:text-[#0A84FF]'
                                  : 'bg-black/[0.05] text-slate-600 dark:bg-white/[0.08] dark:text-zinc-300'
                              }`}
                            >
                              {tx.type === 'income' ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              ) : tx.type === 'transfer' ? (
                                <ArrowLeftRight className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-white">
                                {tx.merchant}
                              </p>
                              {(tx.note || (tx.tags && tx.tags.length > 0)) && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                                  {tx.note && <span className="max-w-xs truncate">{tx.note}</span>}
                                  {tx.tags?.map((t) => (
                                    <button
                                      key={t}
                                      type="button"
                                      onClick={() =>
                                        setFilter((f) => ({ ...f, tag: f.tag === t ? '' : t }))
                                      }
                                      className="font-medium text-[#007AFF] hover:underline dark:text-[#0A84FF]"
                                    >
                                      #{t}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                          {tx.type === 'transfer'
                            ? 'Transfer Rekening'
                            : splitCount > 1
                            ? `${splitCount} Kategori (Split)`
                            : cat?.name ?? 'Lainnya'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                          {tx.type === 'transfer'
                            ? `${acc?.name ?? ''} -> ${toAcc?.name ?? ''}`
                            : acc?.name ?? '-'}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-right font-mono-num text-sm font-semibold whitespace-nowrap ${
                            tx.type === 'income'
                              ? 'text-emerald-700 dark:text-[#30D158]'
                              : tx.type === 'transfer'
                              ? 'text-[#007AFF] dark:text-[#0A84FF]'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}
                          {formatCurrency(tx.amount, currency, privacyMode, false, rates)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onDuplicateTx(tx)}
                              aria-label={`Duplikat transaksi ${tx.merchant}`}
                              title="Duplikat Transaksi"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditTx(tx)}
                              aria-label={`Ubah transaksi ${tx.merchant}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTx(tx.id)}
                              aria-label={`Hapus transaksi ${tx.merchant}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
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
        )}

        {filtered.length > TRANSACTIONS_PER_PAGE && (
          <nav className="flex items-center justify-between border-t border-black/[0.06] px-4 py-3 dark:border-white/[0.08]" aria-label="Halaman transaksi">
            <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} className="min-h-[44px] rounded-xl px-4 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:text-zinc-200">
              Sebelumnya
            </button>
            <span className="font-mono-num text-xs text-slate-500 dark:text-zinc-400">Halaman {currentPage} dari {totalPages}</span>
            <button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} className="min-h-[44px] rounded-xl px-4 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:text-zinc-200">
              Berikutnya
            </button>
          </nav>
        )}
      </section>

      <ImportCsvModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        state={state}
        onConfirmImport={(rows, skipDup) => {
          const count = onImportCsv(rows, skipDup);
          setImportNotice(`Berhasil mengimpor ${count} transaksi baru dari file CSV.`);
          return count;
        }}
      />
    </div>
  );
}
