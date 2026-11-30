import { CalendarRange } from 'lucide-react';
import type { PayCycleConfig } from '../types/finance';
import { describePayCycle, getTodayISODate, normalizePayCycle } from '../utils/finance';

interface PayCycleFieldsProps {
  value: PayCycleConfig;
  onChange: (value: PayCycleConfig) => void;
}

export function PayCycleFields({ value, onChange }: PayCycleFieldsProps) {
  const cycle = normalizePayCycle(value);
  const update = (patch: Partial<PayCycleConfig>) => onChange({ ...cycle, ...patch });

  return (
    <div className="space-y-3 rounded-2xl border border-black/[0.06] bg-black/[0.025] p-3.5 dark:border-white/[0.08] dark:bg-white/[0.035]">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
        <CalendarRange className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        Siklus gajian bebas
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="pay-cycle-frequency" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
            Frekuensi
          </label>
          <select
            id="pay-cycle-frequency"
            value={cycle.frequency}
            onChange={(event) => update({ frequency: event.target.value as PayCycleConfig['frequency'] })}
            className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
          >
            <option value="monthly">Bulanan</option>
            <option value="interval">Interval hari bebas</option>
          </select>
        </div>
        {cycle.frequency === 'monthly' ? (
          <div>
            <label htmlFor="pay-cycle-day" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Tanggal mulai (1–31)
            </label>
            <input
              id="pay-cycle-day"
              type="number"
              min={1}
              max={31}
              value={cycle.dayOfMonth}
              onChange={(event) => update({ dayOfMonth: Math.max(1, Math.min(31, Number(event.target.value) || 1)) })}
              className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
            />
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="pay-cycle-interval" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Ulangi setiap (hari)
              </label>
              <select
                id="pay-cycle-interval"
                value={[1, 7, 14, 28, 30].includes(cycle.intervalDays) ? String(cycle.intervalDays) : 'custom'}
                onChange={(event) => {
                  if (event.target.value !== 'custom') update({ intervalDays: Number(event.target.value) });
                }}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="1">Setiap hari</option>
                <option value="7">Mingguan (7 hari)</option>
                <option value="14">Dua mingguan (14 hari)</option>
                <option value="28">Setiap 28 hari</option>
                <option value="30">Setiap 30 hari</option>
                <option value="custom">Interval lainnya</option>
              </select>
            </div>
            <div>
              <label htmlFor="pay-cycle-anchor" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Tanggal mulai acuan
              </label>
              <input
                id="pay-cycle-anchor"
                type="date"
                value={cycle.anchorDate}
                max="2099-12-31"
                onChange={(event) => update({ anchorDate: event.target.value || getTodayISODate() })}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            {![1, 7, 14, 28, 30].includes(cycle.intervalDays) && (
              <div>
                <label htmlFor="pay-cycle-custom-interval" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Interval khusus (1–90 hari)
                </label>
                <input
                  id="pay-cycle-custom-interval"
                  type="number"
                  min={1}
                  max={90}
                  value={cycle.intervalDays}
                  onChange={(event) => update({ intervalDays: Math.max(1, Math.min(90, Number(event.target.value) || 1)) })}
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}
          </>
        )}
      </div>
      <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">{describePayCycle(cycle)}</p>
    </div>
  );
}
