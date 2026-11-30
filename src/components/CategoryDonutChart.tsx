import React from 'react';
import type { CurrencyCode } from '../types/finance';
import { DEFAULT_EXCHANGE_RATES, formatCurrency, type CategoryBreakdownItem } from '../utils/finance';

interface CategoryDonutChartProps {
  items: CategoryBreakdownItem[];
  currency: CurrencyCode;
  privacyMode: boolean;
  exchangeRates?: Record<CurrencyCode, number>;
}

export function CategoryDonutChart({
  items,
  currency,
  privacyMode,
  exchangeRates = DEFAULT_EXCHANGE_RATES,
}: CategoryDonutChartProps) {
  const [hoveredCat, setHoveredCat] = React.useState<string | null>(null);
  const total = items.reduce((acc, i) => acc + i.amount, 0);

  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = items.map((item) => {
    const fraction = total > 0 ? item.amount / total : 0;
    const dashLength = fraction * circumference;
    const offset = cumulativeOffset;
    cumulativeOffset += dashLength;
    return { ...item, dashLength, offset };
  });

  const activeItem = items.find((i) => i.categoryId === hoveredCat);

  if (items.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-500 dark:text-zinc-400">
        Belum ada pengeluaran pada periode ini.
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-black/[0.05] dark:stroke-white/[0.08]"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => (
            <circle
              key={seg.categoryId}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={hoveredCat === seg.categoryId ? strokeWidth + 4 : strokeWidth}
              strokeDasharray={`${seg.dashLength} ${circumference}`}
              strokeDashoffset={-seg.offset}
              className="cursor-pointer transition-all duration-150"
              opacity={hoveredCat && hoveredCat !== seg.categoryId ? 0.45 : 1}
              onMouseEnter={() => setHoveredCat(seg.categoryId)}
              onMouseLeave={() => setHoveredCat(null)}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <span className="max-w-[96px] truncate text-[11px] font-medium text-slate-500 dark:text-zinc-400">
            {activeItem ? activeItem.categoryName : 'Total Keluar'}
          </span>
          <span className="mt-0.5 font-mono-num text-xs font-bold text-slate-900 dark:text-white">
            {formatCurrency(activeItem ? activeItem.amount : total, currency, privacyMode, true, exchangeRates)}
          </span>
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 divide-y divide-black/[0.06] dark:divide-white/[0.08]">
        {items.slice(0, 6).map((item) => (
          <div
            key={item.categoryId}
            onMouseEnter={() => setHoveredCat(item.categoryId)}
            onMouseLeave={() => setHoveredCat(null)}
            className="flex items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-xs transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span className="truncate font-medium text-slate-700 dark:text-zinc-200">
                {item.categoryName}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="font-mono-num text-[11px] text-slate-500 dark:text-zinc-400">
                {item.percentage}%
              </span>
              <span className="font-mono-num text-xs font-semibold text-slate-900 dark:text-white">
                {formatCurrency(item.amount, currency, privacyMode, false, exchangeRates)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
