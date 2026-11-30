export type AccountType = 'bank' | 'ewallet' | 'cash' | 'credit' | 'investment';

export type CurrencyCode = 'IDR' | 'USD' | 'SGD';

export interface Account {
  id: string;
  name: string;
  institution: string;
  type: AccountType;
  balance: number; // Stored in account's native currency (negative on credit = owed)
  currency?: CurrencyCode; // Defaults to 'IDR'
  limit?: number; // Credit limit
  color: string;
  accountNumberLast4?: string;
  includeInNetWorth: boolean;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface TransactionSplit {
  categoryId: string;
  amount: number;
  note?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  categoryId: string;
  accountId: string;
  toAccountId?: string;
  merchant: string;
  note: string;
  tags?: string[];
  splits?: TransactionSplit[];
  sourceType?: 'bill' | 'goal' | 'debt';
  sourceId?: string;
  createdAt: string;
}

export type CategoryGroup = 'needs' | 'wants' | 'savings' | 'income' | 'transfer';

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  group: CategoryGroup;
  color: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  limit: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  accountId: string;
  category: string;
}

export interface RecurringBill {
  id: string;
  name: string;
  amount: number;
  categoryId: string;
  accountId: string;
  dueDay: number; // 1-31
  frequency: 'monthly' | 'yearly';
  dueMonth?: number; // 1-12, required for yearly bills
  lastPaidMonth?: string; // YYYY-MM
  autoPay: boolean;
}

export interface DebtRecord {
  id: string;
  personOrEntity: string;
  type: 'payable' | 'receivable';
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  note: string;
  accountId: string;
}

export type AssetClass = 'Saham' | 'Reksadana' | 'Emas' | 'Obligasi' | 'Deposito' | 'Kripto';

export interface InvestmentHolding {
  id: string;
  accountId: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  units: number;
  avgBuyPrice: number;
  currentPrice: number;
}

export interface CategorizationRule {
  id: string;
  keyword: string;
  categoryId: string;
  type: 'expense' | 'income';
}

export type ThemeMode = 'light' | 'dark' | 'ambient-light' | 'ambient-dark';
export type DisplayStyle = 'classic' | 'iphone';
export type AmbientPalette = 'emerald' | 'sunset' | 'ocean';

export type PayCycleFrequency = 'monthly' | 'interval';

export interface PayCycleConfig {
  frequency: PayCycleFrequency;
  dayOfMonth: number; // 1..31
  intervalDays: number; // 1..90
  anchorDate: string; // YYYY-MM-DD
}

export interface FinanceSettings {
  currency: CurrencyCode;
  theme: ThemeMode;
  displayStyle?: DisplayStyle;
  ambientPalette?: AmbientPalette;
  cycleStartDay: number; // Legacy monthly setting, kept for backup compatibility
  payCycle?: PayCycleConfig;
  privacyMode: boolean;
  hapticsEnabled?: boolean;
  userName: string;
  userTitle?: string;
  userEmail?: string;
  userPhone?: string;
  userBio?: string;
  userAvatar?: string; // Data URL or local path
  userAvatarColor?: string;
  monthlyIncomeTarget?: number;
  emergencyFundMonths?: number;
  defaultTab?: AppNavTab;
  autoProcessRecurringBills?: boolean;
  isSampleData?: boolean;
  exchangeRates?: Record<CurrencyCode, number>; // 1 unit to IDR
  budgetAlertThresholdPct?: number; // Default 80
  savingsTargetPct?: number; // Default 20
  hasCompletedOnboarding?: boolean;
  hasCompletedTour?: boolean;
}

export interface FinanceState {
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  goals: SavingsGoal[];
  bills: RecurringBill[];
  debts: DebtRecord[];
  holdings: InvestmentHolding[];
  rules: CategorizationRule[];
  settings: FinanceSettings;
}

export interface TransactionFilter {
  search: string;
  type: 'all' | TransactionType;
  categoryId: string;
  accountId: string;
  monthKey: string; // 'all' or 'YYYY-MM'
  dateFrom?: string;
  dateTo?: string;
  tag?: string;
  sortBy: 'newest' | 'oldest' | 'highest' | 'lowest';
}

export type AppNavTab =
  | 'overview'
  | 'transactions'
  | 'budgets'
  | 'accounts'
  | 'goals'
  | 'calendar'
  | 'analytics'
  | 'calculators'
  | 'settings';
