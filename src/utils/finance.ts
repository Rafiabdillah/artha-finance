import type {
  Account,
  AssetClass,
  Budget,
  CategorizationRule,
  Category,
  CurrencyCode,
  DebtRecord,
  FinanceState,
  InvestmentHolding,
  PayCycleConfig,
  RecurringBill,
  SavingsGoal,
  Transaction,
  TransactionFilter,
  TransactionSplit,
  TransactionType,
} from '../types/finance';

export interface MutationResult<T = FinanceState> {
  ok: boolean;
  error?: string;
  state?: T;
}

export const DEFAULT_EXCHANGE_RATES: Record<CurrencyCode, number> = {
  IDR: 1,
  USD: 15850,
  SGD: 11850,
};

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getTodayISODate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(now: Date = new Date()): string {
  return getTodayISODate(now).slice(0, 7);
}

export function getDefaultFutureDate(monthsAhead = 6, now: Date = new Date()): string {
  const target = new Date(now.getFullYear(), now.getMonth() + monthsAhead, now.getDate());
  return getTodayISODate(target);
}

export type PayCycleSetting = number | PayCycleConfig;

export function normalizePayCycle(setting: PayCycleSetting = 1): PayCycleConfig {
  if (typeof setting === 'number') {
    return {
      frequency: 'monthly',
      dayOfMonth: Math.max(1, Math.min(31, Math.round(setting) || 1)),
      intervalDays: 1,
      anchorDate: getTodayISODate(),
    };
  }
  return {
    frequency: setting.frequency === 'interval' ? 'interval' : 'monthly',
    dayOfMonth: Math.max(1, Math.min(31, Math.round(setting.dayOfMonth) || 1)),
    intervalDays: Math.max(1, Math.min(90, Math.round(setting.intervalDays) || 1)),
    anchorDate: isValidISODate(setting.anchorDate) ? setting.anchorDate : getTodayISODate(),
  };
}

function addDaysISO(dateStr: string, days: number): string {
  const date = new Date(`${dateStr}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getMonthlyCycleDateRange(monthKey: string, dayOfMonth: number) {
  if (dayOfMonth === 1) {
    const days = getDaysInMonth(monthKey);
    return {
      startDate: `${monthKey}-01`,
      endDate: `${monthKey}-${String(days).padStart(2, '0')}`,
      totalDays: days,
    };
  }
  const prevMonth = shiftMonthKey(monthKey, -1);
  const startDate = `${prevMonth}-${String(Math.min(dayOfMonth, getDaysInMonth(prevMonth))).padStart(2, '0')}`;
  const endDay = Math.min(dayOfMonth, getDaysInMonth(monthKey)) - 1;
  const endDate = `${monthKey}-${String(endDay).padStart(2, '0')}`;
  const totalDays = Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000) + 1;
  return { startDate, endDate, totalDays };
}

function getIntervalCycleDateRange(monthKey: string, cycle: PayCycleConfig, today: string) {
  const monthStart = `${monthKey}-01`;
  const interval = cycle.intervalDays;
  let startDate = addDaysISO(cycle.anchorDate, Math.floor((Date.parse(`${monthStart}T00:00:00Z`) - Date.parse(`${cycle.anchorDate}T00:00:00Z`)) / 86_400_000 / interval) * interval);
  let endDate = addDaysISO(startDate, interval - 1);
  while (endDate < monthStart) {
    startDate = addDaysISO(startDate, interval);
    endDate = addDaysISO(startDate, interval - 1);
  }
  if (today.slice(0, 7) === monthKey) {
    while (endDate < today) {
      startDate = addDaysISO(startDate, interval);
      endDate = addDaysISO(startDate, interval - 1);
    }
    return { startDate, endDate, totalDays: interval };
  }
  while (getMonthKey(endDate) === monthKey) {
    const nextStart = addDaysISO(startDate, interval);
    const nextEnd = addDaysISO(nextStart, interval - 1);
    if (getMonthKey(nextEnd) !== monthKey) break;
    startDate = nextStart;
    endDate = nextEnd;
  }
  return { startDate, endDate, totalDays: interval };
}

export function getCycleDateRange(monthKey: string, setting: PayCycleSetting = 1, todayStr = getTodayISODate()) {
  const cycle = normalizePayCycle(setting);
  return cycle.frequency === 'monthly'
    ? getMonthlyCycleDateRange(monthKey, cycle.dayOfMonth)
    : getIntervalCycleDateRange(monthKey, cycle, todayStr);
}

export function getCycleKeyForDate(dateStr: string, setting: PayCycleSetting = 1): string {
  const cycle = normalizePayCycle(setting);
  if (cycle.frequency === 'interval') {
    const cycleIndex = Math.floor(
      (Date.parse(`${dateStr}T00:00:00Z`) - Date.parse(`${cycle.anchorDate}T00:00:00Z`)) /
        86_400_000 /
        cycle.intervalDays
    );
    const startDate = addDaysISO(cycle.anchorDate, cycleIndex * cycle.intervalDays);
    return getMonthKey(addDaysISO(startDate, cycle.intervalDays - 1));
  }
  const monthKey = dateStr.slice(0, 7);
  const { endDate } = getMonthlyCycleDateRange(monthKey, cycle.dayOfMonth);
  if (dateStr > endDate) {
    return getMonthKey(getMonthlyCycleDateRange(shiftMonthKey(monthKey, 1), cycle.dayOfMonth).endDate);
  }
  return getMonthKey(endDate);
}

export function getEffectiveDaysElapsed(
  monthKey: string,
  todayStr: string = getTodayISODate(),
  setting: PayCycleSetting = 1
): number {
  const { startDate, endDate } = getCycleDateRange(monthKey, setting, todayStr);
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  const totalDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
  if (todayStr < startDate) return 1;
  if (todayStr >= endDate) return totalDays;
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  return Math.max(1, Math.min(totalDays, Math.round((todayMs - startMs) / 86_400_000) + 1));
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = new Date(Date.UTC(y, m + delta, 1));
  const nextY = d.getUTCFullYear();
  const nextM = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${nextY}-${nextM}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export function isDateInCycle(dateStr: string, monthKey: string, setting: PayCycleSetting = 1): boolean {
  if (monthKey === 'all') return true;
  const { startDate, endDate } = getCycleDateRange(monthKey, setting);
  return dateStr >= startDate && dateStr <= endDate;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${months[idx]} ${yStr}`;
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${months[idx]} ${yStr.slice(2)}`;
}

export function formatCycleRangeLabel(monthKey: string, setting: PayCycleSetting = 1): string {
  const cycle = normalizePayCycle(setting);
  if (cycle.frequency === 'monthly' && cycle.dayOfMonth === 1) return formatMonthLabel(monthKey);
  const { startDate, endDate } = getCycleDateRange(monthKey, cycle);
  return `${formatDateShort(startDate)} – ${formatDateShort(endDate)}`;
}

export function formatCompactCycleRangeLabel(monthKey: string, setting: PayCycleSetting = 1): string {
  const cycle = normalizePayCycle(setting);
  if (cycle.frequency === 'monthly' && cycle.dayOfMonth === 1) return formatShortMonthLabel(monthKey);
  const { startDate, endDate } = getCycleDateRange(monthKey, cycle);
  const start = formatDateShort(startDate).replace(` ${startDate.slice(0, 4)}`, '');
  const end = formatDateShort(endDate).replace(` ${endDate.slice(0, 4)}`, '');
  if (startDate.slice(0, 7) === endDate.slice(0, 7)) {
    return `${Number(startDate.slice(8, 10))}–${Number(endDate.slice(8, 10))} ${end.slice(end.indexOf(' ') + 1)}`;
  }
  return `${start} – ${end}`;
}

export function describePayCycle(setting: PayCycleSetting = 1): string {
  const cycle = normalizePayCycle(setting);
  return cycle.frequency === 'monthly'
    ? `Bulanan, mulai tanggal ${cycle.dayOfMonth}`
    : `Setiap ${cycle.intervalDays} hari, mulai ${formatDateShort(cycle.anchorDate)}`;
}

export function formatDateShort(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${months[mIdx]} ${parts[0]}`;
}

export function convertToIDR(
  amount: number,
  fromCurrency: CurrencyCode = 'IDR',
  rates: Record<CurrencyCode, number> = DEFAULT_EXCHANGE_RATES
): number {
  const rate = rates[fromCurrency] ?? DEFAULT_EXCHANGE_RATES[fromCurrency] ?? 1;
  return Math.round(amount * rate);
}

export function formatNativeCurrency(
  amountInNative: number,
  currency: CurrencyCode = 'IDR',
  privacyMode = false
): string {
  if (privacyMode) {
    return currency === 'IDR' ? 'Rp ••••••' : `${currency} ••••`;
  }
  const abs = Math.abs(amountInNative);
  const sign = amountInNative < 0 ? '-' : '';
  if (currency === 'IDR') {
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
  }
  const symbol = currency === 'USD' ? '$' : 'S$';
  return `${sign}${symbol}${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCurrency(
  amountInIDR: number,
  currency: CurrencyCode = 'IDR',
  privacyMode = false,
  compact = false,
  rates: Record<CurrencyCode, number> = DEFAULT_EXCHANGE_RATES
): string {
  if (privacyMode) {
    return currency === 'IDR' ? 'Rp ••••••' : `${currency === 'USD' ? '$' : 'S$'} ••••`;
  }
  const rate = rates[currency] ?? DEFAULT_EXCHANGE_RATES[currency] ?? 1;
  const converted = amountInIDR / rate;
  const abs = Math.abs(converted);
  const sign = converted < 0 ? '-' : '';
  const symbol = currency === 'IDR' ? 'Rp ' : currency === 'USD' ? '$' : 'S$';

  if (compact) {
    if (currency === 'IDR') {
      if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
      if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
      if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)}rb`;
    } else {
      if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`;
      if (abs >= 1_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
    }
  }

  if (currency === 'IDR') {
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
  }

  return `${sign}${symbol}${abs.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface AccountSummary {
  liquidCash: number;
  investments: number;
  liabilities: number;
  netWorth: number;
  totalAssets: number;
  creditLimitTotal: number;
  creditUsedTotal: number;
  creditUtilizationPct: number;
}

export function computeAccountSummary(
  accounts: Account[],
  debts: DebtRecord[] = [],
  exchangeRates: Record<CurrencyCode, number> = DEFAULT_EXCHANGE_RATES
): AccountSummary {
  let liquidCash = 0;
  let investments = 0;
  let liabilities = 0;
  let creditLimitTotal = 0;
  let creditUsedTotal = 0;

  for (const acc of accounts) {
    if (!acc.includeInNetWorth) continue;
    const balIDR = convertToIDR(acc.balance, acc.currency ?? 'IDR', exchangeRates);
    const limitIDR = acc.limit ? convertToIDR(acc.limit, acc.currency ?? 'IDR', exchangeRates) : 0;

    if (acc.type === 'bank' || acc.type === 'ewallet' || acc.type === 'cash') {
      if (balIDR >= 0) liquidCash += balIDR;
      else liabilities += Math.abs(balIDR);
    } else if (acc.type === 'investment') {
      if (balIDR >= 0) investments += balIDR;
      else liabilities += Math.abs(balIDR);
    } else if (acc.type === 'credit') {
      if (balIDR < 0) {
        const owed = Math.abs(balIDR);
        liabilities += owed;
        creditUsedTotal += owed;
      } else {
        liquidCash += balIDR;
      }
      if (limitIDR > 0) {
        creditLimitTotal += limitIDR;
      }
    }
  }

  let receivables = 0;
  for (const debt of debts) {
    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    if (debt.type === 'payable') liabilities += remaining;
    else receivables += remaining;
  }

  const totalAssets = liquidCash + investments + receivables;
  const netWorth = totalAssets - liabilities;
  const creditUtilizationPct =
    creditLimitTotal > 0 ? Math.min(100, Math.round((creditUsedTotal / creditLimitTotal) * 100)) : 0;

  return {
    liquidCash,
    investments,
    liabilities,
    netWorth,
    totalAssets,
    creditLimitTotal,
    creditUsedTotal,
    creditUtilizationPct,
  };
}

export interface MonthlyCashflow {
  income: number;
  expense: number;
  netCashflow: number;
  savingsRate: number;
  transactionCount: number;
  dailyAverageExpense: number;
}

export function computeMonthlyCashflow(
  transactions: Transaction[],
  monthKey: string,
  elapsedDaysInMonth?: number,
  setting: PayCycleSetting = 1
): MonthlyCashflow {
  let income = 0;
  let expense = 0;
  let transactionCount = 0;

  for (const tx of transactions) {
    if (!isDateInCycle(tx.date, monthKey, setting)) continue;
    transactionCount += 1;
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expense += tx.amount;
  }

  const netCashflow = income - expense;
  const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : 0;
  const { totalDays } = getCycleDateRange(monthKey, setting);
  const daysDivisor = elapsedDaysInMonth && elapsedDaysInMonth > 0 ? elapsedDaysInMonth : totalDays;
  const dailyAverageExpense = Math.round(expense / Math.max(1, daysDivisor));

  return {
    income,
    expense,
    netCashflow,
    savingsRate,
    transactionCount,
    dailyAverageExpense,
  };
}

export interface TrendPoint {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
  savingsRate: number;
}

export function computeMonthlyTrend(
  transactions: Transaction[],
  endMonthKey: string,
  monthsCount = 6,
  setting: PayCycleSetting = 1
): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const mk = shiftMonthKey(endMonthKey, -i);
    const cf = computeMonthlyCashflow(transactions, mk, undefined, setting);
    points.push({
      monthKey: mk,
      label: formatShortMonthLabel(mk),
      income: cf.income,
      expense: cf.expense,
      net: cf.netCashflow,
      savingsRate: cf.savingsRate,
    });
  }
  return points;
}

function getEffectiveSlices(tx: Transaction): Array<{ categoryId: string; amount: number }> {
  if (tx.splits && tx.splits.length > 0) {
    return tx.splits.map((s) => ({ categoryId: s.categoryId, amount: s.amount }));
  }
  return [{ categoryId: tx.categoryId, amount: tx.amount }];
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string;
  amount: number;
  percentage: number;
  count: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  type: 'expense' | 'income' = 'expense',
  setting: PayCycleSetting = 1
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { amount: number; count: number }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    if (!isDateInCycle(tx.date, monthKey, setting)) continue;
    const slices = getEffectiveSlices(tx);
    for (const slice of slices) {
      grandTotal += slice.amount;
      const prev = totals.get(slice.categoryId) ?? { amount: 0, count: 0 };
      totals.set(slice.categoryId, { amount: prev.amount + slice.amount, count: prev.count + 1 });
    }
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [catId, data] of totals.entries()) {
    const cat = catMap.get(catId);
    items.push({
      categoryId: catId,
      categoryName: cat?.name ?? 'Lainnya',
      color: cat?.color ?? '#64748B',
      amount: data.amount,
      percentage: grandTotal > 0 ? Math.round((data.amount / grandTotal) * 1000) / 10 : 0,
      count: data.count,
    });
  }

  return items.sort((a, b) => b.amount - a.amount);
}

export interface BudgetStatus {
  budgetId: string;
  categoryId: string;
  categoryName: string;
  color: string;
  limit: number;
  spent: number;
  remaining: number;
  utilizationPct: number;
  status: 'safe' | 'warning' | 'over';
  dailyAllowance: number;
}

export function computeBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  currentDayOfMonth = 27,
  setting: PayCycleSetting = 1,
  warningThresholdPct = 80
): BudgetStatus[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (!isDateInCycle(tx.date, monthKey, setting)) continue;
    for (const slice of getEffectiveSlices(tx)) {
      spentByCategory.set(slice.categoryId, (spentByCategory.get(slice.categoryId) ?? 0) + slice.amount);
    }
  }

  const { totalDays } = getCycleDateRange(monthKey, setting);
  const daysRemaining = Math.max(1, totalDays - Math.min(totalDays, currentDayOfMonth) + 1);
  const warnLimit = Math.max(50, Math.min(99, Math.round(warningThresholdPct)));

  return budgets
    .map((b) => {
      const cat = catMap.get(b.categoryId);
      const spent = spentByCategory.get(b.categoryId) ?? 0;
      const remaining = b.limit - spent;
      const utilizationPct = b.limit > 0 ? Math.round((spent / b.limit) * 1000) / 10 : 0;
      let status: BudgetStatus['status'] = 'safe';
      if (utilizationPct >= 100) status = 'over';
      else if (utilizationPct >= warnLimit) status = 'warning';

      return {
        budgetId: b.id,
        categoryId: b.categoryId,
        categoryName: cat?.name ?? 'Kategori',
        color: cat?.color ?? '#059669',
        limit: b.limit,
        spent,
        remaining,
        utilizationPct,
        status,
        dailyAllowance: remaining > 0 ? Math.round(remaining / daysRemaining) : 0,
      };
    })
    .sort((a, b) => b.utilizationPct - a.utilizationPct);
}

export interface Allocation503020 {
  income: number;
  needsSpent: number;
  wantsSpent: number;
  savingsSurplus: number;
  needsPct: number;
  wantsPct: number;
  savingsPct: number;
}

export function compute503020Breakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  setting: PayCycleSetting = 1
): Allocation503020 {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  let income = 0;
  let needsSpent = 0;
  let wantsSpent = 0;
  let explicitSavings = 0;

  for (const tx of transactions) {
    if (!isDateInCycle(tx.date, monthKey, setting)) continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      for (const slice of getEffectiveSlices(tx)) {
        const cat = catMap.get(slice.categoryId);
        if (cat?.group === 'wants') wantsSpent += slice.amount;
        else if (cat?.group === 'savings') explicitSavings += slice.amount;
        else needsSpent += slice.amount;
      }
    }
  }

  const netSurplus = Math.max(0, income - (needsSpent + wantsSpent + explicitSavings));
  const savingsSurplus = explicitSavings + netSurplus;
  const base = income > 0 ? income : Math.max(1, needsSpent + wantsSpent + explicitSavings);

  return {
    income,
    needsSpent,
    wantsSpent,
    savingsSurplus,
    needsPct: Math.round((needsSpent / base) * 1000) / 10,
    wantsPct: Math.round((wantsSpent / base) * 1000) / 10,
    savingsPct: Math.round((savingsSurplus / base) * 1000) / 10,
  };
}

function adjustAccountsForTransaction(
  accounts: Account[],
  tx: Pick<Transaction, 'type' | 'amount' | 'accountId' | 'toAccountId'>,
  direction: 1 | -1,
  rates: Record<CurrencyCode, number> = DEFAULT_EXCHANGE_RATES
): Account[] {
  return accounts.map((acc) => {
    const rate = rates[acc.currency ?? 'IDR'] ?? 1;
    const nativeDelta = rate > 0 ? tx.amount / rate : tx.amount;

    if (tx.type === 'expense') {
      if (acc.id === tx.accountId) {
        return { ...acc, balance: Math.round((acc.balance - nativeDelta * direction) * 100) / 100 };
      }
      return acc;
    }
    if (tx.type === 'income') {
      if (acc.id === tx.accountId) {
        return { ...acc, balance: Math.round((acc.balance + nativeDelta * direction) * 100) / 100 };
      }
      return acc;
    }
    if (tx.type === 'transfer') {
      if (acc.id === tx.accountId) {
        return { ...acc, balance: Math.round((acc.balance - nativeDelta * direction) * 100) / 100 };
      }
      if (tx.toAccountId && acc.id === tx.toAccountId) {
        return { ...acc, balance: Math.round((acc.balance + nativeDelta * direction) * 100) / 100 };
      }
    }
    return acc;
  });
}

export interface AddTransactionInput {
  type: TransactionType;
  amount: number;
  date: string;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  merchant: string;
  note: string;
  tags?: string[];
  splits?: TransactionSplit[];
}

function validateSplits(
  type: TransactionType,
  amount: number,
  splits?: TransactionSplit[]
): string | null {
  if (!splits || splits.length === 0) return null;
  if (type === 'transfer') return 'Transfer tidak dapat dipecah per kategori.';
  let sum = 0;
  for (const s of splits) {
    if (!Number.isFinite(s.amount) || s.amount <= 0) {
      return 'Setiap nominal pecahan kategori harus lebih besar dari 0.';
    }
    if (!s.categoryId) return 'Semua pecahan kategori wajib memilih kategori.';
    sum += Math.round(s.amount);
  }
  if (sum !== Math.round(amount)) {
    return `Total pecahan kategori (Rp ${sum.toLocaleString('id-ID')}) harus sama dengan nominal transaksi (Rp ${Math.round(amount).toLocaleString('id-ID')}).`;
  }
  return null;
}

function validateTransactionInput(state: FinanceState, input: AddTransactionInput): string | null {
  if (!['expense', 'income', 'transfer'].includes(input.type)) return 'Tipe transaksi tidak valid.';
  if (!Number.isFinite(input.amount) || input.amount <= 0) return 'Nominal transaksi harus lebih besar dari 0.';
  if (!isValidISODate(input.date)) return 'Tanggal transaksi tidak valid.';
  if (typeof input.merchant !== 'string' || !input.merchant.trim()) return 'Nama transaksi / merchant wajib diisi.';
  if (!state.accounts.some((account) => account.id === input.accountId)) return 'Rekening sumber tidak ditemukan.';
  if (input.type === 'transfer') {
    if (!input.toAccountId) return 'Rekening tujuan wajib dipilih untuk transfer.';
    if (input.toAccountId === input.accountId) return 'Rekening asal dan tujuan tidak boleh sama.';
    if (!state.accounts.some((account) => account.id === input.toAccountId)) return 'Rekening tujuan tidak ditemukan.';
    if (!state.categories.some((category) => category.id === 'cat_transfer')) return 'Kategori sistem transfer belum tersedia.';
  } else {
    const category = state.categories.find((item) => item.id === input.categoryId);
    if (!category || category.type !== input.type) return 'Kategori transaksi tidak valid untuk tipe ini.';
  }
  const splitErr = validateSplits(input.type, input.amount, input.splits);
  if (splitErr) return splitErr;
  for (const split of input.splits ?? []) {
    const category = state.categories.find((item) => item.id === split.categoryId);
    if (!category || category.type !== input.type) return 'Kategori pecahan transaksi tidak valid.';
  }
  return null;
}

export function applyAddTransaction(
  state: FinanceState,
  input: AddTransactionInput,
  idOverride?: string,
  createdAtOverride?: string
): MutationResult {
  const validationError = validateTransactionInput(state, input);
  if (validationError) return { ok: false, error: validationError };

  const cleanTags = (input.tags ?? [])
    .map((t) => t.trim().replace(/^#/, '').toLowerCase())
    .filter(Boolean);

  const cleanSplits =
    input.splits && input.splits.length > 0
      ? input.splits.map((s) => ({
          categoryId: s.categoryId,
          amount: Math.round(s.amount),
          note: s.note?.trim(),
        }))
      : undefined;

  const newTx: Transaction = {
    id: idOverride ?? `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: input.type,
    amount: Math.round(input.amount),
    date: input.date,
    categoryId:
      input.type === 'transfer'
        ? 'cat_transfer'
        : cleanSplits
        ? cleanSplits[0].categoryId
        : input.categoryId,
    accountId: input.accountId,
    toAccountId: input.type === 'transfer' ? input.toAccountId : undefined,
    merchant: input.merchant.trim(),
    note: input.note.trim(),
    tags: cleanTags.length > 0 ? cleanTags : undefined,
    splits: cleanSplits,
    createdAt: createdAtOverride ?? new Date().toISOString(),
  };

  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const nextAccounts = adjustAccountsForTransaction(state.accounts, newTx, 1, rates);

  return {
    ok: true,
    state: {
      ...state,
      accounts: nextAccounts,
      transactions: [newTx, ...state.transactions],
    },
  };
}

export function applyUpdateTransaction(
  state: FinanceState,
  txId: string,
  input: AddTransactionInput
): MutationResult {
  const existing = state.transactions.find((t) => t.id === txId);
  if (!existing) {
    return { ok: false, error: 'Transaksi tidak ditemukan.' };
  }
  if (existing.sourceType) {
    return { ok: false, error: 'Transaksi otomatis tidak dapat diedit langsung. Ubah data tagihan, target, atau utang sumbernya.' };
  }
  const validationError = validateTransactionInput(state, input);
  if (validationError) return { ok: false, error: validationError };

  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const revertedAccounts = adjustAccountsForTransaction(state.accounts, existing, -1, rates);
  const cleanTags = (input.tags ?? [])
    .map((t) => t.trim().replace(/^#/, '').toLowerCase())
    .filter(Boolean);
  const cleanSplits =
    input.splits && input.splits.length > 0
      ? input.splits.map((s) => ({
          categoryId: s.categoryId,
          amount: Math.round(s.amount),
          note: s.note?.trim(),
        }))
      : undefined;

  const updatedTx: Transaction = {
    ...existing,
    type: input.type,
    amount: Math.round(input.amount),
    date: input.date,
    categoryId:
      input.type === 'transfer'
        ? 'cat_transfer'
        : cleanSplits
        ? cleanSplits[0].categoryId
        : input.categoryId,
    accountId: input.accountId,
    toAccountId: input.type === 'transfer' ? input.toAccountId : undefined,
    merchant: input.merchant.trim(),
    note: input.note.trim(),
    tags: cleanTags.length > 0 ? cleanTags : undefined,
    splits: cleanSplits,
  };
  const nextAccounts = adjustAccountsForTransaction(revertedAccounts, updatedTx, 1, rates);

  return {
    ok: true,
    state: {
      ...state,
      accounts: nextAccounts,
      transactions: state.transactions.map((t) => (t.id === txId ? updatedTx : t)),
    },
  };
}

export function applyDeleteTransaction(state: FinanceState, txId: string): MutationResult {
  const existing = state.transactions.find((t) => t.id === txId);
  if (!existing) {
    return { ok: false, error: 'Transaksi tidak ditemukan.' };
  }
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const revertedAccounts = adjustAccountsForTransaction(state.accounts, existing, -1, rates);
  const next: FinanceState = {
    ...state,
    accounts: revertedAccounts,
    transactions: state.transactions.filter((t) => t.id !== txId),
  };
  if (existing.sourceType === 'bill' && existing.sourceId) {
    next.bills = next.bills.map((bill) =>
      bill.id === existing.sourceId && bill.lastPaidMonth === getMonthKey(existing.date)
        ? { ...bill, lastPaidMonth: undefined }
        : bill
    );
  }
  if (existing.sourceType === 'goal' && existing.sourceId) {
    next.goals = next.goals.map((goal) =>
      goal.id === existing.sourceId
        ? { ...goal, currentAmount: Math.max(0, goal.currentAmount - existing.amount) }
        : goal
    );
  }
  if (existing.sourceType === 'debt' && existing.sourceId) {
    next.debts = next.debts.map((debt) =>
      debt.id === existing.sourceId
        ? { ...debt, paidAmount: Math.max(0, debt.paidAmount - existing.amount) }
        : debt
    );
  }
  return { ok: true, state: next };
}

export function applyBulkDeleteTransactions(state: FinanceState, txIds: string[]): MutationResult {
  const idSet = new Set(txIds);
  if (idSet.size === 0) return { ok: true, state };
  let next = state;
  for (const tx of state.transactions) {
    if (idSet.has(tx.id)) {
      const res = applyDeleteTransaction(next, tx.id);
      if (res.ok && res.state) next = res.state;
    }
  }
  return { ok: true, state: next };
}

export function applyUpdateCategory(
  state: FinanceState,
  catId: string,
  patch: Partial<Pick<Category, 'name' | 'group' | 'color'>>
): MutationResult {
  const target = state.categories.find((c) => c.id === catId);
  if (!target) return { ok: false, error: 'Kategori tidak ditemukan.' };
  const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
  if (!nextName) return { ok: false, error: 'Nama kategori wajib diisi.' };

  return {
    ok: true,
    state: {
      ...state,
      categories: state.categories.map((c) =>
        c.id === catId
          ? {
              ...c,
              name: nextName,
              group: target.type === 'income' ? 'income' : patch.group ?? c.group,
              color: patch.color ?? c.color,
            }
          : c
      ),
    },
  };
}

export function applyDeleteCategory(state: FinanceState, catId: string): MutationResult {
  const target = state.categories.find((c) => c.id === catId);
  if (!target) return { ok: false, error: 'Kategori tidak ditemukan.' };
  if (catId === 'cat_transfer') {
    return { ok: false, error: 'Kategori sistem Transfer Antar Rekening tidak dapat dihapus.' };
  }
  const sameTypeOthers = state.categories.filter((c) => c.type === target.type && c.id !== catId);
  if (sameTypeOthers.length === 0) {
    return {
      ok: false,
      error: `Minimal harus menyisakan satu kategori ${target.type === 'income' ? 'pemasukan' : 'pengeluaran'}.`,
    };
  }
  const fallbackId = sameTypeOthers[0].id;

  return {
    ok: true,
    state: {
      ...state,
      categories: state.categories.filter((c) => c.id !== catId),
      budgets: state.budgets.filter((b) => b.categoryId !== catId),
      bills: state.bills.map((b) =>
        b.categoryId === catId ? { ...b, categoryId: fallbackId } : b
      ),
      rules: (state.rules ?? []).map((r) =>
        r.categoryId === catId ? { ...r, categoryId: fallbackId } : r
      ),
      transactions: state.transactions.map((tx) => {
        const nextSplits = tx.splits?.map((s) =>
          s.categoryId === catId ? { ...s, categoryId: fallbackId } : s
        );
        const nextCatId = tx.categoryId === catId ? fallbackId : tx.categoryId;
        if (nextCatId === tx.categoryId && !nextSplits) return tx;
        return {
          ...tx,
          categoryId: nextCatId,
          splits: nextSplits,
        };
      }),
    },
  };
}

export function applyUpdateRule(
  state: FinanceState,
  ruleId: string,
  patch: Partial<Pick<CategorizationRule, 'keyword' | 'categoryId' | 'type'>>
): MutationResult {
  const target = (state.rules ?? []).find((r) => r.id === ruleId);
  if (!target) return { ok: false, error: 'Aturan tidak ditemukan.' };
  const nextKeyword = patch.keyword !== undefined ? patch.keyword.trim().toLowerCase() : target.keyword;
  if (!nextKeyword) return { ok: false, error: 'Kata kunci aturan wajib diisi.' };

  return {
    ok: true,
    state: {
      ...state,
      rules: (state.rules ?? []).map((r) =>
        r.id === ruleId
          ? {
              ...r,
              keyword: nextKeyword,
              type: patch.type ?? r.type,
              categoryId: patch.categoryId ?? r.categoryId,
            }
          : r
      ),
    },
  };
}

export function getAllTransactionTags(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  for (const tx of transactions) {
    for (const tag of tx.tags ?? []) {
      const clean = tag.trim().toLowerCase();
      if (clean) set.add(clean);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function fallbackCategoryId(state: FinanceState, type: 'expense' | 'income'): string {
  const preferredId = type === 'income' ? 'cat_lainnya_in' : 'cat_tagihan';
  return state.categories.find((category) => category.id === preferredId)?.id ??
    state.categories.find((category) => category.type === type)?.id ?? '';
}

export function applyReconcileAccount(
  state: FinanceState,
  accountId: string,
  actualBalanceNative: number,
  date: string
): MutationResult {
  const acc = state.accounts.find((a) => a.id === accountId);
  if (!acc) return { ok: false, error: 'Rekening tidak ditemukan.' };
  if (!Number.isFinite(actualBalanceNative)) {
    return { ok: false, error: 'Saldo aktual tidak valid.' };
  }
  const diffNative = actualBalanceNative - acc.balance;
  if (Math.abs(diffNative) < 0.01) {
    return { ok: true, state };
  }

  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const diffIDR = convertToIDR(Math.abs(diffNative), acc.currency ?? 'IDR', rates);
  const type: TransactionType = diffNative > 0 ? 'income' : 'expense';
  const categoryId = fallbackCategoryId(state, type);
  if (!categoryId) return { ok: false, error: 'Kategori penyesuaian saldo belum tersedia.' };

  return applyAddTransaction(state, {
    type,
    amount: Math.max(1, diffIDR),
    date,
    categoryId,
    accountId,
    merchant: `Penyesuaian Saldo (${acc.name})`,
    note: 'Rekonsiliasi otomatis agar saldo cocok dengan mutasi bank',
    tags: ['rekonsiliasi'],
  });
}

export function applyContributeGoal(
  state: FinanceState,
  goalId: string,
  amount: number,
  sourceAccountId: string,
  date: string
): MutationResult {
  const goal = state.goals.find((g) => g.id === goalId);
  if (!goal) return { ok: false, error: 'Target tabungan tidak ditemukan.' };
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Nominal setoran harus lebih besar dari 0.' };
  }
  const sourceAcc = state.accounts.find((a) => a.id === sourceAccountId);
  if (!sourceAcc) return { ok: false, error: 'Rekening sumber tidak ditemukan.' };

  const rounded = Math.round(amount);
  const isSameAccount = sourceAccountId === goal.accountId;
  const nextGoals = state.goals.map((goal) =>
    goal.id === goalId ? { ...goal, currentAmount: goal.currentAmount + rounded } : goal
  );
  if (isSameAccount) {
    return { ok: true, state: { ...state, goals: nextGoals } };
  }

  const txResult = applyAddTransaction(state, {
    type: 'transfer',
    amount: rounded,
    date,
    categoryId: 'cat_transfer',
    accountId: sourceAccountId,
    toAccountId: goal.accountId,
    merchant: `Setoran: ${goal.name}`,
    note: `Alokasi dana untuk target ${goal.name}`,
    tags: ['tabungan'],
  });

  if (!txResult.ok || !txResult.state) return txResult;
  const newTxId = txResult.state.transactions[0]?.id;
  return {
    ok: true,
    state: {
      ...txResult.state,
      goals: nextGoals,
      transactions: txResult.state.transactions.map((tx) =>
        tx.id === newTxId ? { ...tx, sourceType: 'goal', sourceId: goalId } : tx
      ),
    },
  };
}

export function getBillDueDate(bill: RecurringBill, monthKey: string): string | null {
  if (bill.frequency === 'yearly' && bill.dueMonth !== Number(monthKey.slice(5, 7))) return null;
  const day = String(Math.min(getDaysInMonth(monthKey), bill.dueDay)).padStart(2, '0');
  return `${monthKey}-${day}`;
}

export function isBillDueInMonth(bill: RecurringBill, monthKey: string): boolean {
  return getBillDueDate(bill, monthKey) !== null;
}

export function applyPayBill(state: FinanceState, billId: string, date: string): MutationResult {
  const bill = state.bills.find((b) => b.id === billId);
  if (!bill) return { ok: false, error: 'Tagihan tidak ditemukan.' };
  const monthKey = getMonthKey(date);
  if (!isValidISODate(date) || !isBillDueInMonth(bill, monthKey)) {
    return { ok: false, error: 'Tagihan tidak jatuh tempo pada bulan atau tanggal ini.' };
  }
  if (bill.lastPaidMonth === monthKey) {
    return { ok: false, error: 'Tagihan bulan ini sudah dibayar.' };
  }

  const txResult = applyAddTransaction(state, {
    type: 'expense',
    amount: bill.amount,
    date,
    categoryId: bill.categoryId,
    accountId: bill.accountId,
    merchant: bill.name,
    note: `Pembayaran tagihan rutin (${formatMonthLabel(monthKey)})`,
    tags: ['tagihan-rutin'],
  });

  if (!txResult.ok || !txResult.state) return txResult;
  const newTxId = txResult.state.transactions[0]?.id;

  return {
    ok: true,
    state: {
      ...txResult.state,
      bills: txResult.state.bills.map((b) =>
        b.id === billId ? { ...b, lastPaidMonth: monthKey } : b
      ),
      transactions: txResult.state.transactions.map((tx) =>
        tx.id === newTxId ? { ...tx, sourceType: 'bill', sourceId: billId } : tx
      ),
    },
  };
}

export function applyProcessDueAutoBills(
  state: FinanceState,
  activeMonth: string,
  currentDayOfMonth: number
): { state: FinanceState; processedCount: number } {
  let next = state;
  let processedCount = 0;

  for (const bill of state.bills) {
    if (!bill.autoPay) continue;
    if (bill.lastPaidMonth === activeMonth) continue;
    const dueDate = getBillDueDate(bill, activeMonth);
    if (!dueDate || Number(dueDate.slice(8, 10)) > currentDayOfMonth) continue;

    const res = applyPayBill(next, bill.id, dueDate);
    if (res.ok && res.state) {
      next = res.state;
      processedCount += 1;
    }
  }

  return { state: next, processedCount };
}

export function applyRecordDebtPayment(
  state: FinanceState,
  debtId: string,
  amount: number,
  accountId: string,
  date: string
): MutationResult {
  const debt = state.debts.find((d) => d.id === debtId);
  if (!debt) return { ok: false, error: 'Catatan utang/piutang tidak ditemukan.' };
  const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: 'Nominal pembayaran harus lebih besar dari 0.' };
  }
  if (amount > remaining) {
    return { ok: false, error: 'Nominal melebihi sisa tagihan.' };
  }

  const rounded = Math.round(amount);
  const type = debt.type === 'payable' ? 'expense' : 'income';
  const categoryId = fallbackCategoryId(state, type);
  if (!categoryId) return { ok: false, error: 'Kategori pembayaran utang/piutang belum tersedia.' };
  const txResult = applyAddTransaction(state, {
    type,
    amount: rounded,
    date,
    categoryId,
    accountId,
    merchant:
      debt.type === 'payable'
        ? `Cicilan Utang: ${debt.personOrEntity}`
        : `Pelunasan Piutang: ${debt.personOrEntity}`,
    note: debt.note,
    tags: [debt.type === 'payable' ? 'cicilan' : 'piutang'],
  });

  if (!txResult.ok || !txResult.state) return txResult;
  const newTxId = txResult.state.transactions[0]?.id;

  return {
    ok: true,
    state: {
      ...txResult.state,
      debts: txResult.state.debts.map((d) =>
        d.id === debtId ? { ...d, paidAmount: Math.min(d.totalAmount, d.paidAmount + rounded) } : d
      ),
      transactions: txResult.state.transactions.map((tx) =>
        tx.id === newTxId ? { ...tx, sourceType: 'debt', sourceId: debtId } : tx
      ),
    },
  };
}

export function calculateGoalMonthlyPace(goal: SavingsGoal, todayStr: string): number {
  const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
  if (remaining === 0) return 0;

  const [ty, tm] = todayStr.split('-').map(Number);
  const [gy, gm] = goal.targetDate.split('-').map(Number);
  const monthsLeft = Math.max(1, (gy - ty) * 12 + (gm - tm));
  return Math.ceil(remaining / monthsLeft);
}

export function calculateEmergencyRunwayMonths(
  liquidCash: number,
  monthlyAverageExpense: number
): number {
  if (monthlyAverageExpense <= 0) return 0;
  return Math.round((liquidCash / monthlyAverageExpense) * 10) / 10;
}

export function filterTransactions(
  transactions: Transaction[],
  filter: TransactionFilter,
  categories: Category[],
  setting: PayCycleSetting = 1
): Transaction[] {
  const catNameMap = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
  const q = filter.search.trim().toLowerCase();

  const filtered = transactions.filter((tx) => {
    if (filter.type !== 'all' && tx.type !== filter.type) return false;

    if (filter.dateFrom && tx.date < filter.dateFrom) return false;
    if (filter.dateTo && tx.date > filter.dateTo) return false;

    if (!filter.dateFrom && !filter.dateTo && filter.monthKey !== 'all') {
      if (!isDateInCycle(tx.date, filter.monthKey, setting)) return false;
    }

    if (filter.categoryId !== 'all') {
      const matchesPrimary = tx.categoryId === filter.categoryId;
      const matchesSplit = tx.splits?.some((s) => s.categoryId === filter.categoryId) ?? false;
      if (!matchesPrimary && !matchesSplit) return false;
    }

    if (
      filter.accountId !== 'all' &&
      tx.accountId !== filter.accountId &&
      tx.toAccountId !== filter.accountId
    ) {
      return false;
    }

    if (filter.tag && !(tx.tags ?? []).includes(filter.tag.toLowerCase())) {
      return false;
    }

    if (q) {
      const catName = catNameMap.get(tx.categoryId) ?? '';
      const tagHit = (tx.tags ?? []).some((t) => t.toLowerCase().includes(q));
      const hit =
        tx.merchant.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        catName.includes(q) ||
        tagHit;
      if (!hit) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (filter.sortBy === 'newest') {
      const dateDiff = b.date.localeCompare(a.date);
      return dateDiff !== 0 ? dateDiff : b.createdAt.localeCompare(a.createdAt);
    }
    if (filter.sortBy === 'oldest') {
      const dateDiff = a.date.localeCompare(b.date);
      return dateDiff !== 0 ? dateDiff : a.createdAt.localeCompare(b.createdAt);
    }
    if (filter.sortBy === 'highest') return b.amount - a.amount;
    return a.amount - b.amount;
  });
}

export function detectCategoryFromRules(
  merchant: string,
  type: 'expense' | 'income',
  rules: CategorizationRule[],
  fallbackCategoryId: string
): string {
  const lower = merchant.toLowerCase();
  for (const rule of rules) {
    if (rule.type !== type) continue;
    const keywords = rule.keyword
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (keywords.some((kw) => lower.includes(kw))) {
      return rule.categoryId;
    }
  }
  return fallbackCategoryId;
}

export interface ParsedCsvRow {
  rowIndex: number;
  date: string;
  type: TransactionType;
  merchant: string;
  amount: number;
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  note: string;
  isDuplicate: boolean;
}

function parseCsvRecords(csvText: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (ch === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(field.trim());
      field = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && csvText[i + 1] === '\n') i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) records.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (inQuotes) return [];
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) records.push(row);
  if (records[0]) records[0][0] = records[0][0].replace(/^\uFEFF/, '');
  return records;
}

function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function transactionFingerprint(
  tx: Pick<Transaction, 'date' | 'amount' | 'merchant' | 'type' | 'accountId' | 'toAccountId'>
): string {
  const base = [tx.date, Math.round(tx.amount), tx.merchant.trim().toLowerCase(), tx.type, tx.accountId];
  return tx.type === 'transfer'
    ? [...base, tx.toAccountId ?? ''].join('|')
    : base.join('|');
}

export function parseCsvPreview(
  csvText: string,
  state: FinanceState,
  targetAccountId: string
): ParsedCsvRow[] {
  const records = parseCsvRecords(csvText);
  if (records.length === 0) return [];

  const firstCols = records[0].map((c) => c.toLowerCase());
  const hasHeader = firstCols.some(
    (c) => c.includes('tanggal') || c.includes('date') || c.includes('nominal') || c.includes('amount')
  );
  const dataRows = hasHeader ? records.slice(1) : records;
  const fingerprints = new Set(state.transactions.map(transactionFingerprint));
  const fallbackExp = state.categories.find((c) => c.type === 'expense')?.id ?? '';
  const fallbackInc = state.categories.find((c) => c.type === 'income')?.id ?? '';
  const accountLookup = new Map(
    state.accounts.flatMap((account) => [
      [account.id.toLowerCase(), account.id] as const,
      [account.name.trim().toLowerCase(), account.id] as const,
    ])
  );
  const parsed: ParsedCsvRow[] = [];

  dataRows.forEach((cols, idx) => {
    if (cols.length < 3) return;

    let date = cols[0];
    if (!isValidISODate(date)) {
      const m = date.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (!m) return;
      date = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      if (!isValidISODate(date)) return;
    }

    let type: TransactionType = 'expense';
    let merchant = '';
    let rawAmountStr = '';
    let note = '';
    let sourceName = '';
    let targetName = '';

    if (cols.length >= 7) {
      const typeLabel = cols[1].toLowerCase();
      type = typeLabel.includes('transfer')
        ? 'transfer'
        : typeLabel.includes('masuk') || typeLabel.includes('income')
        ? 'income'
        : 'expense';
      merchant = cols[2];
      sourceName = cols[4];
      targetName = cols[5];
      rawAmountStr = cols[6];
      note = cols[7] ?? '';
    } else if (cols.length === 4 || cols.length === 5) {
      const col1Lower = cols[1].toLowerCase();
      if (col1Lower === 'pemasukan' || col1Lower === 'income' || col1Lower === 'kredit' || col1Lower === 'cr') {
        type = 'income';
        merchant = cols[2];
        rawAmountStr = cols[3];
        note = cols[4] ?? '';
      } else if (col1Lower === 'pengeluaran' || col1Lower === 'expense' || col1Lower === 'debit' || col1Lower === 'db') {
        type = 'expense';
        merchant = cols[2];
        rawAmountStr = cols[3];
        note = cols[4] ?? '';
      } else {
        merchant = cols[1];
        rawAmountStr = cols[2];
        note = cols[3] ?? '';
        type = rawAmountStr.trim().startsWith('+') ? 'income' : 'expense';
      }
    } else {
      merchant = cols[1];
      rawAmountStr = cols[2];
      type = rawAmountStr.trim().startsWith('+') ? 'income' : 'expense';
    }

    const numeric = Math.abs(Number(rawAmountStr.replace(/[^0-9.-]/g, '')));
    if (!Number.isFinite(numeric) || numeric <= 0 || !merchant.trim()) return;

    const accountId = type === 'transfer'
      ? accountLookup.get(sourceName.trim().toLowerCase())
      : targetAccountId;
    const toAccountId = type === 'transfer'
      ? accountLookup.get(targetName.trim().toLowerCase())
      : undefined;
    if (!accountId || !state.accounts.some((account) => account.id === accountId)) return;
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) return;

    const categoryId = type === 'transfer'
      ? 'cat_transfer'
      : detectCategoryFromRules(
          merchant,
          type,
          state.rules ?? [],
          type === 'income' ? fallbackInc : fallbackExp
        );
    if (type !== 'transfer' && !state.categories.some((category) => category.id === categoryId)) return;

    const candidate = {
      date,
      amount: Math.round(numeric),
      merchant: merchant.trim(),
      type,
      accountId,
      toAccountId,
    };
    const fingerprint = transactionFingerprint(candidate);
    const isDuplicate = fingerprints.has(fingerprint);
    fingerprints.add(fingerprint);
    parsed.push({
      rowIndex: idx + 1,
      ...candidate,
      categoryId,
      note: note.trim(),
      isDuplicate,
    });
  });

  return parsed;
}

export function applyImportTransactions(
  state: FinanceState,
  rows: ParsedCsvRow[],
  skipDuplicates = true
): { state: FinanceState; importedCount: number } {
  let next = state;
  let importedCount = 0;

  for (const row of rows) {
    if (skipDuplicates && row.isDuplicate) continue;
    const res = applyAddTransaction(next, {
      type: row.type,
      amount: row.amount,
      date: row.date,
      categoryId: row.categoryId,
      accountId: row.accountId,
      toAccountId: row.toAccountId,
      merchant: row.merchant,
      note: row.note || 'Impor mutasi CSV',
      tags: ['impor-csv'],
    });
    if (res.ok && res.state) {
      next = res.state;
      importedCount += 1;
    }
  }

  return { state: next, importedCount };
}

export interface PortfolioSummary {
  totalCostBasis: number;
  totalMarketValue: number;
  unrealizedPnL: number;
  returnPct: number;
  byClass: Array<{ assetClass: AssetClass; value: number; pct: number }>;
}

export function computePortfolioSummary(holdings: InvestmentHolding[]): PortfolioSummary {
  let totalCostBasis = 0;
  let totalMarketValue = 0;
  const classMap = new Map<AssetClass, number>();

  for (const h of holdings) {
    const cost = Math.round(h.units * h.avgBuyPrice);
    const val = Math.round(h.units * h.currentPrice);
    totalCostBasis += cost;
    totalMarketValue += val;
    classMap.set(h.assetClass, (classMap.get(h.assetClass) ?? 0) + val);
  }

  const unrealizedPnL = totalMarketValue - totalCostBasis;
  const returnPct =
    totalCostBasis > 0 ? Math.round((unrealizedPnL / totalCostBasis) * 1000) / 10 : 0;

  const byClass = Array.from(classMap.entries())
    .map(([assetClass, value]) => ({
      assetClass,
      value,
      pct: totalMarketValue > 0 ? Math.round((value / totalMarketValue) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    totalCostBasis,
    totalMarketValue,
    unrealizedPnL,
    returnPct,
    byClass,
  };
}

export interface CalendarDayCell {
  date: string;
  dayNumber: number;
  income: number;
  expense: number;
  scheduledBills: RecurringBill[];
}

export interface CashflowCalendarSummary {
  days: CalendarDayCell[];
  leadingEmptySlots: number;
  scheduledUnpaidTotal: number;
  currentLiquidCash: number;
  projectedEndBalance: number;
}

export function computeCashflowCalendar(
  state: FinanceState,
  monthKey: string
): CashflowCalendarSummary {
  const totalDays = getDaysInMonth(monthKey);
  const firstDayDate = new Date(`${monthKey}-01T00:00:00Z`);
  // Monday-first grid (0 = Senin .. 6 = Minggu)
  const utcDay = firstDayDate.getUTCDay();
  const leadingEmptySlots = utcDay === 0 ? 6 : utcDay - 1;

  const days: CalendarDayCell[] = [];
  const transactionsByDate = new Map<string, { income: number; expense: number }>();
  const billsByDueDay = new Map<number, RecurringBill[]>();
  let scheduledUnpaidTotal = 0;

  for (const tx of state.transactions) {
    if (!tx.date.startsWith(monthKey)) continue;
    const totals = transactionsByDate.get(tx.date) ?? { income: 0, expense: 0 };
    if (tx.type === 'income') totals.income += tx.amount;
    else if (tx.type === 'expense') totals.expense += tx.amount;
    transactionsByDate.set(tx.date, totals);
  }

  for (const bill of state.bills) {
    if (!isBillDueInMonth(bill, monthKey)) continue;
    const dueDay = Math.min(bill.dueDay, totalDays);
    const scheduledBills = billsByDueDay.get(dueDay) ?? [];
    scheduledBills.push(bill);
    billsByDueDay.set(dueDay, scheduledBills);
    if (bill.lastPaidMonth !== monthKey) scheduledUnpaidTotal += bill.amount;
  }

  for (let d = 1; d <= totalDays; d += 1) {
    const dayStr = `${monthKey}-${String(d).padStart(2, '0')}`;
    const totals = transactionsByDate.get(dayStr);
    days.push({
      date: dayStr,
      dayNumber: d,
      income: totals?.income ?? 0,
      expense: totals?.expense ?? 0,
      scheduledBills: billsByDueDay.get(d) ?? [],
    });
  }

  const accSummary = computeAccountSummary(
    state.accounts,
    state.debts,
    state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES
  );
  const projectedEndBalance = accSummary.liquidCash - scheduledUnpaidTotal;

  return {
    days,
    leadingEmptySlots,
    scheduledUnpaidTotal,
    currentLiquidCash: accSummary.liquidCash,
    projectedEndBalance,
  };
}

function escapeCSVField(value: string | number): string {
  const raw = String(value);
  const str = /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[]
): string {
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const headers = [
    'Tanggal',
    'Tipe',
    'Keterangan',
    'Kategori',
    'Rekening Asal',
    'Rekening Tujuan',
    'Nominal (IDR)',
    'Catatan',
  ];
  const rows = transactions.map((tx) => [
    escapeCSVField(tx.date),
    escapeCSVField(
      tx.type === 'expense' ? 'Pengeluaran' : tx.type === 'income' ? 'Pemasukan' : 'Transfer'
    ),
    escapeCSVField(tx.merchant),
    escapeCSVField(
      tx.type === 'transfer' ? 'Transfer Antar Rekening' : catMap.get(tx.categoryId) ?? 'Lainnya'
    ),
    escapeCSVField(accMap.get(tx.accountId) ?? '-'),
    escapeCSVField(tx.toAccountId ? accMap.get(tx.toAccountId) ?? '-' : '-'),
    escapeCSVField(tx.amount),
    escapeCSVField(tx.note),
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isMonthKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function hasUniqueStringIds(values: unknown[]): boolean {
  const ids = values.map((value) => isRecord(value) ? value.id : null);
  return ids.every(isNonEmptyString) && new Set(ids).size === ids.length;
}

function isAccount(value: unknown): value is Account {
  if (!isRecord(value)) return false;
  return isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.institution === 'string' &&
    ['bank', 'ewallet', 'cash', 'credit', 'investment'].includes(String(value.type)) &&
    isFiniteNumber(value.balance) &&
    (value.currency === undefined || ['IDR', 'USD', 'SGD'].includes(String(value.currency))) &&
    (value.limit === undefined || (isFiniteNumber(value.limit) && value.limit >= 0)) &&
    typeof value.color === 'string' &&
    typeof value.includeInNetWorth === 'boolean' &&
    isOptionalString(value.accountNumberLast4);
}

function isCategory(value: unknown): value is Category {
  return isRecord(value) && isNonEmptyString(value.id) && isNonEmptyString(value.name) &&
    ['expense', 'income'].includes(String(value.type)) &&
    ['needs', 'wants', 'savings', 'income', 'transfer'].includes(String(value.group)) &&
    typeof value.color === 'string';
}

function isTransaction(value: unknown, accountIds: Set<string>, categoryById: Map<string, Category>): value is Transaction {
  if (!isRecord(value)) return false;
  if (!isNonEmptyString(value.id) || !['expense', 'income', 'transfer'].includes(String(value.type)) ||
    !isFiniteNumber(value.amount) || value.amount <= 0 || !isValidISODate(String(value.date)) ||
    !isNonEmptyString(value.merchant) || typeof value.note !== 'string' ||
    typeof value.createdAt !== 'string' || Number.isNaN(Date.parse(value.createdAt)) ||
    typeof value.accountId !== 'string' || !accountIds.has(value.accountId)) return false;
  if ((value.sourceType === undefined) !== (value.sourceId === undefined)) return false;
  if (value.sourceType !== undefined &&
    (!['bill', 'goal', 'debt'].includes(String(value.sourceType)) || !isNonEmptyString(value.sourceId))) return false;
  if (value.sourceType === 'bill' && value.type !== 'expense') return false;
  if (value.type === 'transfer') {
    return value.categoryId === 'cat_transfer' && typeof value.toAccountId === 'string' &&
      accountIds.has(value.toAccountId) && value.toAccountId !== value.accountId;
  }
  if (typeof value.categoryId !== 'string') return false;
  const category = categoryById.get(value.categoryId);
  if (!category || category.type !== value.type) return false;
  if (value.toAccountId !== undefined) return false;
  if (value.tags !== undefined && (!Array.isArray(value.tags) || !value.tags.every((tag) => typeof tag === 'string'))) return false;
  if (value.splits === undefined) return true;
  return Array.isArray(value.splits) && value.splits.length > 0 && value.splits.every((split) =>
    isRecord(split) && typeof split.categoryId === 'string' && categoryById.has(split.categoryId) &&
    isFiniteNumber(split.amount) && split.amount > 0 && isOptionalString(split.note)
  ) && Math.round(value.splits.reduce((sum, split) => sum + (split as { amount: number }).amount, 0)) === Math.round(value.amount);
}

function isBill(value: unknown, accountIds: Set<string>, expenseCategoryIds: Set<string>): value is RecurringBill {
  if (!isRecord(value)) return false;
  return isNonEmptyString(value.id) && isNonEmptyString(value.name) &&
    isFiniteNumber(value.amount) && value.amount > 0 &&
    typeof value.categoryId === 'string' && expenseCategoryIds.has(value.categoryId) &&
    typeof value.accountId === 'string' && accountIds.has(value.accountId) &&
    Number.isInteger(value.dueDay) && Number(value.dueDay) >= 1 && Number(value.dueDay) <= 31 &&
    ['monthly', 'yearly'].includes(String(value.frequency)) &&
    (value.frequency !== 'yearly' || (Number.isInteger(value.dueMonth) && Number(value.dueMonth) >= 1 && Number(value.dueMonth) <= 12)) &&
    (value.lastPaidMonth === undefined || isMonthKey(value.lastPaidMonth)) &&
    typeof value.autoPay === 'boolean';
}

export function validateImportState(raw: unknown): raw is FinanceState {
  if (!isRecord(raw)) return false;
  const coreArrays = ['accounts', 'transactions', 'categories', 'budgets', 'goals', 'bills', 'debts'];
  if (!coreArrays.every((key) => Array.isArray(raw[key])) || !isRecord(raw.settings)) return false;
  if (!Array.isArray(raw.holdings)) raw.holdings = [];
  if (!Array.isArray(raw.rules)) raw.rules = [];

  const settings = raw.settings;
  if (!['IDR', 'USD', 'SGD'].includes(String(settings.currency))) settings.currency = 'IDR';
  if (!['light', 'dark', 'ambient-light', 'ambient-dark'].includes(String(settings.theme))) settings.theme = 'light';
  if (settings.displayStyle !== 'classic' && settings.displayStyle !== 'iphone') settings.displayStyle = 'iphone';
  if (!['emerald', 'sunset', 'ocean'].includes(String(settings.ambientPalette))) settings.ambientPalette = 'emerald';
  const legacyCycleDay = isFiniteNumber(settings.cycleStartDay)
    ? Math.max(1, Math.min(31, Math.round(settings.cycleStartDay)))
    : 1;
  const storedCycle = isRecord(settings.payCycle) ? settings.payCycle : {};
  const payCycle = normalizePayCycle({
    frequency: storedCycle.frequency === 'interval' ? 'interval' : 'monthly',
    dayOfMonth: isFiniteNumber(storedCycle.dayOfMonth) ? storedCycle.dayOfMonth : legacyCycleDay,
    intervalDays: isFiniteNumber(storedCycle.intervalDays) ? storedCycle.intervalDays : 1,
    anchorDate: isNonEmptyString(storedCycle.anchorDate) ? storedCycle.anchorDate : getTodayISODate(),
  });
  settings.payCycle = payCycle;
  settings.cycleStartDay = payCycle.frequency === 'monthly' ? payCycle.dayOfMonth : 1;
  settings.budgetAlertThresholdPct = isFiniteNumber(settings.budgetAlertThresholdPct)
    ? Math.max(50, Math.min(99, Math.round(settings.budgetAlertThresholdPct)))
    : 80;
  settings.savingsTargetPct = isFiniteNumber(settings.savingsTargetPct)
    ? Math.max(5, Math.min(80, Math.round(settings.savingsTargetPct)))
    : 20;
  if (typeof settings.privacyMode !== 'boolean') settings.privacyMode = false;
  if (!isNonEmptyString(settings.userName)) settings.userName = 'Pengguna Artha';
  for (const key of ['userTitle', 'userEmail', 'userPhone', 'userBio']) {
    if (typeof settings[key] !== 'string') settings[key] = '';
  }
  const userAvatar = typeof settings.userAvatar === 'string' ? settings.userAvatar : '';
  settings.userAvatar = userAvatar.startsWith('/src/assets/')
    ? '/images/avatar-default.jpg'
    : userAvatar && !userAvatar.startsWith('/images/') &&
      !/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(userAvatar)
    ? ''
    : userAvatar;
  if (typeof settings.userAvatarColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(settings.userAvatarColor)) settings.userAvatarColor = '#059669';
  settings.monthlyIncomeTarget = isFiniteNumber(settings.monthlyIncomeTarget) && settings.monthlyIncomeTarget >= 0
    ? settings.monthlyIncomeTarget
    : 0;
  settings.emergencyFundMonths = isFiniteNumber(settings.emergencyFundMonths) && settings.emergencyFundMonths > 0
    ? Math.round(settings.emergencyFundMonths)
    : 6;
  const tabs = ['overview', 'transactions', 'budgets', 'accounts', 'goals', 'calendar', 'analytics', 'calculators', 'settings'];
  if (typeof settings.defaultTab !== 'string' || !tabs.includes(settings.defaultTab)) settings.defaultTab = 'overview';
  for (const key of ['hapticsEnabled', 'autoProcessRecurringBills', 'isSampleData', 'hasCompletedOnboarding', 'hasCompletedTour']) {
    if (typeof settings[key] !== 'boolean') settings[key] = key === 'hapticsEnabled' || key === 'hasCompletedOnboarding' || key === 'hasCompletedTour';
  }
  const rates = isRecord(settings.exchangeRates) ? settings.exchangeRates : {};
  settings.exchangeRates = {
    IDR: 1,
    USD: isFiniteNumber(rates.USD) && rates.USD > 0 ? rates.USD : DEFAULT_EXCHANGE_RATES.USD,
    SGD: isFiniteNumber(rates.SGD) && rates.SGD > 0 ? rates.SGD : DEFAULT_EXCHANGE_RATES.SGD,
  };

  const accounts = raw.accounts as unknown[];
  const categories = raw.categories as unknown[];
  const transactions = raw.transactions as unknown[];
  const budgets = raw.budgets as unknown[];
  const goals = raw.goals as unknown[];
  const bills = raw.bills as unknown[];
  const debts = raw.debts as unknown[];
  const holdings = raw.holdings as unknown[];
  const rules = raw.rules as unknown[];
  if (accounts.length === 0 || !hasUniqueStringIds(accounts) || !accounts.every(isAccount)) return false;
  if (!hasUniqueStringIds(categories) || !categories.every(isCategory)) return false;
  if (transactions.some((transaction) => isRecord(transaction) && transaction.type === 'transfer') &&
    !categories.some((category) => (category as Category).id === 'cat_transfer')) {
    categories.push({ id: 'cat_transfer', name: 'Transfer Antar Rekening', type: 'expense', group: 'transfer', color: '#0D9488' });
  }
  for (const key of ['transactions', 'budgets', 'goals', 'bills', 'debts', 'holdings', 'rules']) {
    const values = raw[key] as unknown[];
    if (!hasUniqueStringIds(values)) return false;
  }

  const accountIds = new Set(accounts.map((account) => (account as Account).id));
  const categoryById = new Map(categories.map((category) => [(category as Category).id, category as Category]));
  const expenseCategoryIds = new Set(categories.filter((category) => (category as Category).type === 'expense').map((category) => (category as Category).id));
  if (!transactions.every((transaction) => isTransaction(transaction, accountIds, categoryById))) return false;
  const goalIds = new Set(goals.map((goal) => (goal as SavingsGoal).id));
  const billIds = new Set(bills.map((bill) => (bill as RecurringBill).id));
  const debtIds = new Set(debts.map((debt) => (debt as DebtRecord).id));
  const sourceIds: Record<NonNullable<Transaction['sourceType']>, Set<string>> = {
    goal: goalIds,
    bill: billIds,
    debt: debtIds,
  };
  if (transactions.some((transaction) => {
    const tx = transaction as Transaction;
    return tx.sourceType && !sourceIds[tx.sourceType].has(tx.sourceId!);
  })) return false;
  if (!budgets.every((budget) => isRecord(budget) && typeof budget.categoryId === 'string' && expenseCategoryIds.has(budget.categoryId) && isFiniteNumber(budget.limit) && budget.limit >= 0)) return false;
  if (!goals.every((goal) => isRecord(goal) && isNonEmptyString(goal.name) && isFiniteNumber(goal.targetAmount) && goal.targetAmount > 0 &&
    isFiniteNumber(goal.currentAmount) && goal.currentAmount >= 0 && isValidISODate(String(goal.targetDate)) &&
    typeof goal.accountId === 'string' && accountIds.has(goal.accountId) && typeof goal.category === 'string')) return false;
  for (const bill of bills) {
    if (isRecord(bill) && bill.frequency === 'yearly' && bill.dueMonth === undefined) {
      bill.dueMonth = isMonthKey(bill.lastPaidMonth) ? Number(bill.lastPaidMonth.slice(5, 7)) : 1;
    }
  }
  if (!bills.every((bill) => isBill(bill, accountIds, expenseCategoryIds))) return false;
  if (!debts.every((debt) => isRecord(debt) && isNonEmptyString(debt.personOrEntity) &&
    ['payable', 'receivable'].includes(String(debt.type)) && isFiniteNumber(debt.totalAmount) && debt.totalAmount > 0 &&
    isFiniteNumber(debt.paidAmount) && debt.paidAmount >= 0 && debt.paidAmount <= debt.totalAmount &&
    isValidISODate(String(debt.dueDate)) && typeof debt.note === 'string' &&
    typeof debt.accountId === 'string' && accountIds.has(debt.accountId))) return false;
  if (!holdings.every((holding) => isRecord(holding) && typeof holding.accountId === 'string' && accountIds.has(holding.accountId) &&
    typeof holding.symbol === 'string' && typeof holding.name === 'string' &&
    ['Saham', 'Reksadana', 'Emas', 'Obligasi', 'Deposito', 'Kripto'].includes(String(holding.assetClass)) &&
    isFiniteNumber(holding.units) && holding.units >= 0 && isFiniteNumber(holding.avgBuyPrice) && holding.avgBuyPrice >= 0 &&
    isFiniteNumber(holding.currentPrice) && holding.currentPrice >= 0)) return false;
  if (!rules.every((rule) => isRecord(rule) && isNonEmptyString(rule.keyword) &&
    ['expense', 'income'].includes(String(rule.type)) && typeof rule.categoryId === 'string' &&
    categories.some((category) => (category as Category).id === rule.categoryId && (category as Category).type === rule.type))) return false;
  return true;
}
