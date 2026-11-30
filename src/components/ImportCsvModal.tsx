import React from 'react';
import { Upload, X } from 'lucide-react';
import type { FinanceState } from '../types/finance';
import {
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  getTodayISODate,
  parseCsvPreview,
  type ParsedCsvRow,
} from '../utils/finance';

interface ImportCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: FinanceState;
  onConfirmImport: (rows: ParsedCsvRow[], skipDuplicates: boolean) => number;
}

function buildSampleCsv(): string {
  const today = new Date(`${getTodayISODate()}T12:00:00`);
  const shift = (days: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + days);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };
  return [
    'Tanggal,Tipe,Keterangan,Nominal,Catatan',
    `${shift(0)},Pengeluaran,Starbucks Reserve Plaza Indonesia,88000,Kopi meeting klien`,
    `${shift(-1)},Pengeluaran,GoRide Stasiun Sudirman,24000,Komuter kantor`,
    `${shift(-2)},Pemasukan,Dividen Reksadana Bulanan,350000,Imbal hasil otomatis`,
  ].join('\n');
}

export function ImportCsvModal({
  isOpen,
  onClose,
  state,
  onConfirmImport,
}: ImportCsvModalProps) {
  const [csvText, setCsvText] = React.useState('');
  const [targetAccountId, setTargetAccountId] = React.useState(state.accounts[0]?.id ?? '');
  const [skipDuplicates, setSkipDuplicates] = React.useState(true);
  const [rows, setRows] = React.useState<ParsedCsvRow[]>([]);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    setRows(parseCsvPreview(csvText, state, targetAccountId));
  }, [csvText, targetAccountId, isOpen, state]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ''));
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleRowCatChange = (rowIndex: number, categoryId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.rowIndex === rowIndex ? { ...r, categoryId } : r))
    );
  };

  const handleImport = () => {
    onConfirmImport(rows, skipDuplicates);
    setCsvText('');
    onClose();
  };

  const importableCount = rows.filter((r) => !(skipDuplicates && r.isDuplicate)).length;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="csv-modal-title"
    >
      <div className="ios-modal-surface flex max-h-[92dvh] w-full max-w-3xl flex-col rounded-t-[26px] border border-black/[0.08] pb-[env(safe-area-inset-bottom)] shadow-2xl dark:border-white/[0.12] sm:rounded-[22px]">
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
          <div>
            <h2 id="csv-modal-title" className="font-display text-[17px] font-bold text-slate-900 dark:text-white">
              Impor Mutasi CSV & Kategorisasi Otomatis
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Unggah file CSV ekspor bank atau tempel teks mutasi dengan deteksi duplikat otomatis
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal impor CSV"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFile}
                className="hidden"
                aria-label="Pilih file CSV mutasi"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-black/[0.05] px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-100 dark:hover:bg-white/[0.14]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Pilih File CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setCsvText(buildSampleCsv())}
                className="min-h-[38px] rounded-full bg-black/[0.04] px-4 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/[0.12]"
              >
                Muat Contoh CSV
              </button>
              {csvText && (
                <button
                  type="button"
                  onClick={() => setCsvText('')}
                  className="min-h-[38px] rounded-full bg-black/[0.04] px-3.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-zinc-400"
                >
                  Bersihkan
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="csv-acc" className="text-xs font-medium text-slate-600 dark:text-zinc-300">
                Rekening Tujuan:
              </label>
              <select
                id="csv-acc"
                value={targetAccountId}
                onChange={(e) => setTargetAccountId(e.target.value)}
                className="ios-input px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <textarea
            rows={4}
            aria-label="Teks mutasi CSV"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="Tempel baris CSV: Tanggal (YYYY-MM-DD), Tipe (Pengeluaran/Pemasukan), Keterangan, Nominal, Catatan"
            className="ios-input w-full p-3.5 font-mono-num text-xs text-slate-900 dark:text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>Lewati transaksi yang terdeteksi duplikat</span>
            </label>
            <span className="font-mono-num text-slate-500 dark:text-zinc-400">
              {importableCount} dari {rows.length} baris siap diimpor
            </span>
          </div>

          {rows.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-black/[0.06] dark:border-white/[0.09]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-black/[0.02] text-slate-500 dark:border-white/[0.09] dark:bg-white/[0.03] dark:text-zinc-400">
                    <th className="px-3.5 py-2.5">Tanggal</th>
                    <th className="px-3.5 py-2.5">Keterangan</th>
                    <th className="px-3.5 py-2.5">Kategori Otomatis</th>
                    <th className="px-3.5 py-2.5 text-right">Nominal</th>
                    <th className="px-3.5 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.07]">
                  {rows.map((row) => (
                    <tr key={row.rowIndex}>
                      <td className="px-3.5 py-2.5 font-mono-num whitespace-nowrap">{row.date}</td>
                      <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-white">
                        {row.merchant}
                      </td>
                      <td className="px-3.5 py-2.5">
                        {row.type === 'transfer' ? (
                          <span className="font-medium text-slate-600 dark:text-zinc-300">
                            Transfer {row.toAccountId ? `ke ${state.accounts.find((a) => a.id === row.toAccountId)?.name ?? 'rekening tujuan'}` : ''}
                          </span>
                        ) : (
                          <select
                            aria-label={`Kategori untuk ${row.merchant}`}
                            value={row.categoryId}
                            onChange={(e) => handleRowCatChange(row.rowIndex, e.target.value)}
                            className="ios-input px-2.5 py-1 text-xs"
                          >
                            {state.categories
                              .filter((c) => c.type === row.type)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono-num whitespace-nowrap">
                        {row.type === 'income' ? '+' : '-'}
                        {formatCurrency(
                          row.amount,
                          state.settings.currency,
                          false,
                          false,
                          state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        {row.isDuplicate ? (
                          <span className="font-semibold text-amber-700 dark:text-amber-400">Duplikat</span>
                        ) : (
                          <span className="font-semibold text-emerald-700 dark:text-[#30D158]">Baru</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-black/[0.06] px-6 py-4 dark:border-white/[0.09]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-full bg-black/[0.05] px-5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={importableCount === 0}
            onClick={handleImport}
            className="min-h-[40px] rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition-all hover:bg-emerald-700 disabled:opacity-45 dark:bg-[#30D158] dark:text-black"
          >
            Impor {importableCount} Transaksi
          </button>
        </div>
      </div>
    </div>
  );
}
