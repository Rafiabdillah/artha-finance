import React from 'react';
import type { CurrencyCode } from '../types/finance';
import { DEFAULT_EXCHANGE_RATES, formatCurrency, type TrendPoint } from '../utils/finance';

interface CashflowChartProps {
  data: TrendPoint[];
  currency: CurrencyCode;
  privacyMode: boolean;
  exchangeRates?: Record<CurrencyCode, number>;
}

export function CashflowChart({
  data,
  currency,
  privacyMode,
  exchangeRates = DEFAULT_EXCHANGE_RATES,
}: CashflowChartProps) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null);

  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const ceiling = Math.ceil(maxVal / 5_000_000) * 5_000_000 || 10_000_000;

  const chartHeight = 220;
  const chartWidth = 640;
  const padLeft = 64;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 32;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const groupWidth = plotW / Math.max(1, data.length);
  const barWidth = Math.min(22, Math.max(10, groupWidth * 0.26));

  const netLinePoints = data
    .map((d, idx) => {
      const cx = padLeft + idx * groupWidth + groupWidth / 2;
      const clampedNet = Math.max(0, d.net);
      const cy = padTop + plotH - (clampedNet / ceiling) * plotH;
      return `${cx},${cy}`;
    })
    .join(' ');

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];
  const activePoint = hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 1];

  return (
    <div>
      {/* Legend & Active Summary */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-[#30D158]" aria-hidden="true" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-zinc-600" aria-hidden="true" />
            Pengeluaran
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-3.5 rounded-full bg-[#007AFF] dark:bg-[#0A84FF]" aria-hidden="true" />
            Surplus Bersih
          </span>
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="font-semibold text-slate-900 dark:text-white">{activePoint.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-emerald-700 dark:text-[#30D158]">
              +{formatCurrency(activePoint.income, currency, privacyMode, true, exchangeRates)}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-mono-num text-slate-700 dark:text-zinc-300">
              -{formatCurrency(activePoint.expense, currency, privacyMode, true, exchangeRates)}
            </span>
          </div>
        )}
      </div>

      <div className="w-full">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Grafik tren pemasukan dan pengeluaran 6 bulan terakhir"
        >
          {gridTicks.map((ratio) => {
            const y = padTop + plotH - ratio * plotH;
            const val = ceiling * ratio;
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  className="stroke-black/[0.06] dark:stroke-white/[0.08]"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-zinc-500 font-mono-num text-[10px]"
                >
                  {privacyMode ? '•••' : formatCurrency(val, currency, false, true, exchangeRates).replace('Rp ', '')}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const cx = padLeft + idx * groupWidth + groupWidth / 2;
            const incH = (d.income / ceiling) * plotH;
            const expH = (d.expense / ceiling) * plotH;
            const incY = padTop + plotH - incH;
            const expY = padTop + plotH - expH;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.monthKey}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={padLeft + idx * groupWidth + 4}
                    y={padTop}
                    width={groupWidth - 8}
                    height={plotH}
                    rx={8}
                    className="fill-black/[0.03] dark:fill-white/[0.05]"
                  />
                )}
                <rect
                  x={cx - barWidth - 2}
                  y={incY}
                  width={barWidth}
                  height={Math.max(2, incH)}
                  rx={4}
                  className="fill-emerald-600 dark:fill-[#30D158] transition-opacity duration-150"
                  opacity={hoveredIdx !== null && !isHovered ? 0.6 : 1}
                />
                <rect
                  x={cx + 2}
                  y={expY}
                  width={barWidth}
                  height={Math.max(2, expH)}
                  rx={4}
                  className="fill-slate-300 dark:fill-zinc-600 transition-opacity duration-150"
                  opacity={hoveredIdx !== null && !isHovered ? 0.6 : 1}
                />
                <text
                  x={cx}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className={`text-[11px] font-medium ${
                    isHovered
                      ? 'fill-slate-900 dark:fill-white'
                      : 'fill-slate-500 dark:fill-zinc-400'
                  }`}
                >
                  {d.label}
                </text>
              </g>
            );
          })}

          {data.length > 1 && (
            <polyline
              fill="none"
              points={netLinePoints}
              className="stroke-[#007AFF] dark:stroke-[#0A84FF]"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {data.map((d, idx) => {
            const cx = padLeft + idx * groupWidth + groupWidth / 2;
            const clampedNet = Math.max(0, d.net);
            const cy = padTop + plotH - (clampedNet / ceiling) * plotH;
            return (
              <circle
                key={`dot_${d.monthKey}`}
                cx={cx}
                cy={cy}
                r={hoveredIdx === idx ? 4.5 : 3}
                className="fill-white stroke-[#007AFF] dark:fill-[#1C1C1E] dark:stroke-[#0A84FF]"
                strokeWidth="2"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
