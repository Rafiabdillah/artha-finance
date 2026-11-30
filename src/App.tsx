import React from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';
import { MobileTabBar } from './components/MobileTabBar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OverviewView } from './components/OverviewView';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { Sidebar } from './components/Sidebar';
import { TAB_TITLES, TopBar } from './components/TopBar';
import { TransactionModal } from './components/TransactionModal';
import { HapticProvider } from './hooks/useHaptic';
import { buildOnboardedFinanceState } from './utils/onboarding';
import {
  createEmptyFinanceState,
  createInitialFinanceState,
  REFERENCE_MONTH,
} from './data/seedData';
import type {
  Account,
  AppNavTab,
  CategorizationRule,
  Category,
  DebtRecord,
  FinanceSettings,
  FinanceState,
  InvestmentHolding,
  RecurringBill,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from './types/finance';
import {
  applyAddTransaction,
  applyBulkDeleteTransactions,
  applyContributeGoal,
  applyDeleteCategory,
  applyDeleteTransaction,
  applyImportTransactions,
  applyPayBill,
  applyProcessDueAutoBills,
  applyReconcileAccount,
  applyRecordDebtPayment,
  applyUpdateCategory,
  applyUpdateRule,
  applyUpdateTransaction,
  computeAccountSummary,
  DEFAULT_EXCHANGE_RATES,
  getBillDueDate,
  getCurrentMonthKey,
  getCycleKeyForDate,
  getTodayISODate,
  normalizePayCycle,
  validateImportState,
  type AddTransactionInput,
  type ParsedCsvRow,
} from './utils/finance';

const STORAGE_KEY = 'artha_finance_state_v1';

const AccountsView = React.lazy(() => import('./components/AccountsView').then((module) => ({ default: module.AccountsView })));
const AnalyticsView = React.lazy(() => import('./components/AnalyticsView').then((module) => ({ default: module.AnalyticsView })));
const BudgetsView = React.lazy(() => import('./components/BudgetsView').then((module) => ({ default: module.BudgetsView })));
const CalculatorsView = React.lazy(() => import('./components/CalculatorsView').then((module) => ({ default: module.CalculatorsView })));
const CalendarView = React.lazy(() => import('./components/CalendarView').then((module) => ({ default: module.CalendarView })));
const GoalsBillsView = React.lazy(() => import('./components/GoalsBillsView').then((module) => ({ default: module.GoalsBillsView })));
const SettingsView = React.lazy(() => import('./components/SettingsView').then((module) => ({ default: module.SettingsView })));
const TransactionsView = React.lazy(() => import('./components/TransactionsView').then((module) => ({ default: module.TransactionsView })));

function loadInitialData(): { state: FinanceState; warning: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (validateImportState(parsed)) return { state: parsed, warning: null };
      return { state: createInitialFinanceState(), warning: 'Data tersimpan tidak valid. Data asli dibiarkan utuh sampai Anda melakukan perubahan atau memulihkan backup.' };
    }
  } catch {
    return { state: createInitialFinanceState(), warning: 'Data tersimpan tidak dapat dibaca. Data asli dibiarkan utuh sampai Anda melakukan perubahan atau memulihkan backup.' };
  }
  return { state: createInitialFinanceState(), warning: null };
}

function resolveInitialMonth(financeState: FinanceState): string {
  const cycle = normalizePayCycle(financeState.settings.payCycle ?? financeState.settings.cycleStartDay);
  return getCycleKeyForDate(getTodayISODate(), cycle);
}

export default function App() {
  const todayStr = getTodayISODate();
  const currentMonthKey = getCurrentMonthKey();
  const currentDayNum = Number(todayStr.slice(8, 10)) || 1;

  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [initialData] = React.useState(loadInitialData);
  const [state, setState] = React.useState<FinanceState>(initialData.state);
  const [storageError, setStorageError] = React.useState<string | null>(initialData.warning);
  const skipInitialPersist = React.useRef(initialData.warning !== null);
  const [activeTab, setActiveTab] = React.useState<AppNavTab>(
    () => state.settings.defaultTab ?? 'overview'
  );
  const [activeMonth, setActiveMonth] = React.useState<string>(() =>
    resolveInitialMonth(state)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [profileOnboardingOpen, setProfileOnboardingOpen] = React.useState(false);
  const [tourOpen, setTourOpen] = React.useState<boolean>(
    () =>
      !isAutostart &&
      state.settings.hasCompletedOnboarding !== false &&
      state.settings.hasCompletedTour === false
  );
  const mainRef = React.useRef<HTMLElement | null>(null);

  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [prefillTx, setPrefillTx] = React.useState<AddTransactionInput | null>(null);

  // Persist to localStorage only
  React.useEffect(() => {
    if (skipInitialPersist.current) {
      skipInitialPersist.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStorageError(null);
    } catch {
      setStorageError('Perubahan belum tersimpan di perangkat. Ekspor backup JSON sekarang dan kurangi ukuran foto profil.');
    }
  }, [state]);

  const displayStyle = state.settings.displayStyle ?? 'iphone';
  const ambientPalette = state.settings.ambientPalette ?? 'emerald';

  // Sync Tailwind dark, ambient, and display style classes on <html>
  React.useEffect(() => {
    const root = document.documentElement;
    const t = state.settings.theme;
    const isDark = t === 'dark' || t === 'ambient-dark';
    root.classList.toggle('dark', isDark);
    root.classList.toggle('ambient-light', t === 'ambient-light');
    root.classList.toggle('ambient-dark', t === 'ambient-dark');
    root.classList.toggle('style-iphone', displayStyle === 'iphone');

    const themeColorMap: Record<ThemeMode, string> = {
      light: '#F2F2F7',
      'ambient-light': '#EDF1F7',
      dark: '#000000',
      'ambient-dark': '#05070E',
    };
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeColorMap[t]);
    }
  }, [state.settings.theme, displayStyle]);

  // Reset scroll position when switching views
  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  // Auto-process due Auto-Pay bills when user enables autoProcessRecurringBills
  React.useEffect(() => {
    if (!state.settings.autoProcessRecurringBills) return;
    setState((prev) => {
      const res = applyProcessDueAutoBills(prev, currentMonthKey, currentDayNum);
      return res.processedCount > 0 ? res.state : prev;
    });
  }, [state.settings.autoProcessRecurringBills, currentMonthKey, currentDayNum]);

  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;

  const accountSummary = React.useMemo(
    () => computeAccountSummary(state.accounts, state.debts, rates),
    [state.accounts, state.debts, rates]
  );

  const handleOpenNewTx = () => {
    setEditingTx(null);
    setPrefillTx(null);
    setTxModalOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setPrefillTx(null);
    setEditingTx(tx);
    setTxModalOpen(true);
  };

  const handleDuplicateTx = (tx: Transaction) => {
    setEditingTx(null);
    setPrefillTx({
      type: tx.type,
      amount: tx.amount,
      date: todayStr,
      categoryId: tx.categoryId,
      accountId: tx.accountId,
      toAccountId: tx.toAccountId,
      merchant: tx.merchant,
      note: tx.note,
      tags: tx.tags,
      splits: tx.splits,
    });
    setTxModalOpen(true);
  };

  const handleSubmitTx = (input: AddTransactionInput, editingId?: string): string | null => {
    const res = editingId
      ? applyUpdateTransaction(state, editingId, input)
      : applyAddTransaction(state, input);
    if (!res.ok || !res.state) {
      return res.error ?? 'Gagal menyimpan transaksi.';
    }
    setState(res.state);
    return null;
  };

  const handleDeleteTx = (txId: string) => {
    const res = applyDeleteTransaction(state, txId);
    if (res.ok && res.state) setState(res.state);
  };

  const handleBulkDeleteTx = (txIds: string[]) => {
    const res = applyBulkDeleteTransactions(state, txIds);
    if (res.ok && res.state) setState(res.state);
  };

  const handleImportCsv = (rows: ParsedCsvRow[], skipDuplicates: boolean): number => {
    const res = applyImportTransactions(state, rows, skipDuplicates);
    if (res.importedCount > 0) {
      setState(res.state);
    }
    return res.importedCount;
  };

  const handleSaveBudget = (categoryId: string, limit: number) => {
    setState((prev) => {
      const exists = prev.budgets.some((b) => b.categoryId === categoryId);
      const budgets = exists
        ? prev.budgets.map((b) => (b.categoryId === categoryId ? { ...b, limit } : b))
        : [...prev.budgets, { id: `bud_${Date.now()}`, categoryId, limit }];
      return { ...prev, budgets };
    });
  };

  const handleDeleteBudget = (budgetId: string) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== budgetId),
    }));
  };

  const handleAddAccount = (acc: Omit<Account, 'id'>) => {
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...acc, id: `acc_${Date.now()}` }],
    }));
  };

  const handleUpdateAccount = (id: string, patch: Partial<Account>) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  };

  const handleDeleteAccount = (id: string): string | null => {
    if (state.accounts.length <= 1) {
      return 'Minimal harus ada satu rekening aktif.';
    }
    const hasTx = state.transactions.some((t) => t.accountId === id || t.toAccountId === id);
    if (hasTx) {
      return 'Rekening tidak bisa dihapus karena masih terhubung dengan riwayat transaksi.';
    }
    const hasReferences = state.goals.some((goal) => goal.accountId === id) ||
      state.bills.some((bill) => bill.accountId === id) ||
      state.debts.some((debt) => debt.accountId === id) ||
      state.holdings.some((holding) => holding.accountId === id);
    if (hasReferences) {
      return 'Rekening tidak bisa dihapus karena masih digunakan oleh target, tagihan, utang, atau investasi.';
    }
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((a) => a.id !== id),
    }));
    return null;
  };

  const handleReconcileAccount = (id: string, actualBalanceNative: number): string | null => {
    const res = applyReconcileAccount(state, id, actualBalanceNative, todayStr);
    if (!res.ok || !res.state) return res.error ?? 'Gagal menyesuaikan saldo rekening.';
    setState(res.state);
    return null;
  };

  const handleAddHolding = (h: Omit<InvestmentHolding, 'id'>) => {
    setState((prev) => ({
      ...prev,
      holdings: [...(prev.holdings ?? []), { ...h, id: `hold_${Date.now()}` }],
    }));
  };

  const handleUpdateHolding = (id: string, patch: Partial<InvestmentHolding>) => {
    setState((prev) => ({
      ...prev,
      holdings: (prev.holdings ?? []).map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  };

  const handleDeleteHolding = (id: string) => {
    setState((prev) => ({
      ...prev,
      holdings: (prev.holdings ?? []).filter((h) => h.id !== id),
    }));
  };

  const handleAddDebt = (input: {
    personOrEntity: string;
    type: 'payable' | 'receivable';
    totalAmount: number;
    dueDate: string;
    note: string;
    accountId: string;
  }) => {
    setState((prev) => ({
      ...prev,
      debts: [
        ...prev.debts,
        {
          id: `debt_${Date.now()}`,
          personOrEntity: input.personOrEntity,
          type: input.type,
          totalAmount: input.totalAmount,
          paidAmount: 0,
          dueDate: input.dueDate,
          note: input.note,
          accountId: input.accountId,
        },
      ],
    }));
  };

  const handleUpdateDebt = (id: string, patch: Partial<DebtRecord>) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  };

  const handlePayDebt = (debtId: string, amount: number, accountId: string): string | null => {
    const res = applyRecordDebtPayment(state, debtId, amount, accountId, todayStr);
    if (!res.ok || !res.state) return res.error ?? 'Gagal mencatat pembayaran.';
    setState(res.state);
    return null;
  };

  const handleDeleteDebt = (debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== debtId),
    }));
  };

  const handleContributeGoal = (
    goalId: string,
    amount: number,
    sourceAccountId: string
  ): string | null => {
    const res = applyContributeGoal(state, goalId, amount, sourceAccountId, todayStr);
    if (!res.ok || !res.state) return res.error ?? 'Gagal menyetor dana.';
    setState(res.state);
    return null;
  };

  const handleAddGoal = (input: Omit<SavingsGoal, 'id'>) => {
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...input, id: `goal_${Date.now()}` }],
    }));
  };

  const handleUpdateGoal = (id: string, patch: Partial<SavingsGoal>) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const handleDeleteGoal = (id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  };

  const handlePayBill = (billId: string): string | null => {
    const bill = state.bills.find((item) => item.id === billId);
    const scheduledDate = bill ? getBillDueDate(bill, activeMonth) : null;
    if (!scheduledDate) return 'Tagihan tidak jatuh tempo pada bulan ini.';
    const billDate = activeMonth === currentMonthKey ? todayStr : scheduledDate;
    const res = applyPayBill(state, billId, billDate);
    if (!res.ok || !res.state) return res.error ?? 'Gagal membayar tagihan.';
    setState(res.state);
    return null;
  };

  const handleProcessAutoBills = (): number => {
    const dayLimit = activeMonth === currentMonthKey ? currentDayNum : 31;
    const res = applyProcessDueAutoBills(state, activeMonth, dayLimit);
    if (res.processedCount > 0) {
      setState(res.state);
    }
    return res.processedCount;
  };

  const handleAddBill = (input: Omit<RecurringBill, 'id'>) => {
    setState((prev) => ({
      ...prev,
      bills: [...prev.bills, { ...input, id: `bill_${Date.now()}` }],
    }));
  };

  const handleUpdateBill = (id: string, patch: Partial<RecurringBill>) => {
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBill = (id: string) => {
    setState((prev) => ({
      ...prev,
      bills: prev.bills.filter((b) => b.id !== id),
    }));
  };

  const handleUpdateSettings = (patch: Partial<FinanceSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleAddCategory = (cat: Omit<Category, 'id'>) => {
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, { ...cat, id: `cat_${Date.now()}` }],
    }));
  };

  const handleUpdateCategory = (
    catId: string,
    patch: Partial<Pick<Category, 'name' | 'group' | 'color'>>
  ): string | null => {
    const res = applyUpdateCategory(state, catId, patch);
    if (!res.ok || !res.state) return res.error ?? 'Gagal memperbarui kategori.';
    setState(res.state);
    return null;
  };

  const handleDeleteCategory = (catId: string): string | null => {
    const res = applyDeleteCategory(state, catId);
    if (!res.ok || !res.state) return res.error ?? 'Gagal menghapus kategori.';
    setState(res.state);
    return null;
  };

  const handleAddRule = (rule: Omit<CategorizationRule, 'id'>) => {
    setState((prev) => ({
      ...prev,
      rules: [...(prev.rules ?? []), { ...rule, id: `rule_${Date.now()}` }],
    }));
  };

  const handleUpdateRule = (
    ruleId: string,
    patch: Partial<Pick<CategorizationRule, 'keyword' | 'categoryId' | 'type'>>
  ): string | null => {
    const res = applyUpdateRule(state, ruleId, patch);
    if (!res.ok || !res.state) return res.error ?? 'Gagal memperbarui aturan.';
    setState(res.state);
    return null;
  };

  const handleDeleteRule = (ruleId: string) => {
    setState((prev) => ({
      ...prev,
      rules: (prev.rules ?? []).filter((r) => r.id !== ruleId),
    }));
  };

  const handleCycleTheme = () => {
    const order: ThemeMode[] = ['light', 'ambient-light', 'dark', 'ambient-dark'];
    const idx = order.indexOf(state.settings.theme);
    const nextTheme = order[(idx + 1) % order.length];
    handleUpdateSettings({ theme: nextTheme });
  };

  const isAmbient =
    state.settings.theme === 'ambient-light' || state.settings.theme === 'ambient-dark';
  const showOnboarding = !isAutostart && (state.settings.hasCompletedOnboarding === false || profileOnboardingOpen);

  if (showOnboarding) {
    return (
      <HapticProvider enabled={state.settings.hapticsEnabled ?? true}>
        <ProfileOnboarding
          initialSettings={state.settings}
          profileOnly={profileOnboardingOpen}
          onLiveAppearanceChange={handleUpdateSettings}
          onComplete={(input, startMode) => {
            if (profileOnboardingOpen) {
              const profile = buildOnboardedFinanceState(input, 'empty').settings;
              setState((previous) => ({
                ...previous,
                settings: {
                  ...previous.settings,
                  ...profile,
                  userPhone: previous.settings.userPhone,
                  privacyMode: previous.settings.privacyMode,
                  hapticsEnabled: previous.settings.hapticsEnabled,
                  exchangeRates: previous.settings.exchangeRates,
                  defaultTab: previous.settings.defaultTab,
                  autoProcessRecurringBills: previous.settings.autoProcessRecurringBills,
                  isSampleData: previous.settings.isSampleData,
                },
              }));
              setProfileOnboardingOpen(false);
              return;
            }
            const next = buildOnboardedFinanceState(input, startMode);
            setState(next);
            setActiveMonth(resolveInitialMonth(next));
            setActiveTab('overview');
            setTourOpen(input.startTourAfter);
          }}
          onSkip={() => {
            if (profileOnboardingOpen) {
              setProfileOnboardingOpen(false);
              return;
            }
            handleUpdateSettings({
              hasCompletedOnboarding: true,
              hasCompletedTour: true,
            });
          }}
        />
      </HapticProvider>
    );
  }

  return (
    <HapticProvider enabled={state.settings.hapticsEnabled ?? true}>
      <div
        className={`relative flex min-h-screen text-slate-900 dark:text-slate-100 ${
          isAmbient ? 'bg-transparent' : 'bg-[#F2F2F7] dark:bg-black'
        }`}
      >
      <AmbientBackdrop theme={state.settings.theme} palette={ambientPalette} />

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        netWorth={accountSummary.netWorth}
        currency={state.settings.currency}
        privacyMode={state.settings.privacyMode}
        onTogglePrivacy={() =>
          handleUpdateSettings({ privacyMode: !state.settings.privacyMode })
        }
        theme={state.settings.theme}
        onCycleTheme={handleCycleTheme}
        displayStyle={displayStyle}
        onToggleDisplayStyle={() =>
          handleUpdateSettings({
            displayStyle: displayStyle === 'iphone' ? 'classic' : 'iphone',
          })
        }
        userName={state.settings.userName}
        userTitle={state.settings.userTitle}
        userAvatar={state.settings.userAvatar}
        userAvatarColor={state.settings.userAvatarColor}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div
        className={`relative z-10 flex min-w-0 flex-1 flex-col ${
          displayStyle === 'iphone'
            ? 'h-dvh overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible'
            : ''
        }`}
      >
        <TopBar
          activeTab={activeTab}
          activeMonth={activeMonth}
          payCycle={normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay)}
          displayStyle={displayStyle}
          theme={state.settings.theme}
          netWorth={accountSummary.netWorth}
          currency={state.settings.currency}
          privacyMode={state.settings.privacyMode}
          onTogglePrivacy={() =>
            handleUpdateSettings({ privacyMode: !state.settings.privacyMode })
          }
          onChangeMonth={setActiveMonth}
          onOpenNewTransaction={handleOpenNewTx}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main
          ref={mainRef}
          className={`mx-auto w-full max-w-[1320px] flex-1 px-4 pt-5 pb-8 sm:px-6 sm:pt-6 sm:pb-10 lg:px-8 ${
            displayStyle === 'iphone' ? 'overflow-y-auto lg:overflow-visible' : ''
          }`}
        >
          {storageError && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-500/25 bg-red-500/10 px-5 py-3 text-xs font-semibold text-red-700 dark:border-[#FF453A]/30 dark:bg-[#FF453A]/10 dark:text-[#FF453A]">
              {storageError}
            </div>
          )}
          <div className="mb-5 sm:hidden">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {TAB_TITLES[activeTab].title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              {TAB_TITLES[activeTab].subtitle}
            </p>
          </div>

          {activeTab === 'overview' && (
            <OverviewView
              state={state}
              activeMonth={activeMonth}
              todayStr={todayStr}
              onNavigate={setActiveTab}
              onEditTx={handleEditTx}
              onPayBill={(id) => {
                handlePayBill(id);
              }}
              onOpenNewTx={handleOpenNewTx}
              onStartEmptyWorkspace={() => {
                setState(createEmptyFinanceState());
                setActiveMonth(currentMonthKey);
              }}
              onDismissSampleBanner={() =>
                handleUpdateSettings({ isSampleData: false })
              }
            />
          )}

          <React.Suspense fallback={
            <div role="status" aria-live="polite" className="ios-card p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
              Memuat tampilan…
            </div>
          }>
          {activeTab === 'transactions' && (
            <TransactionsView
              state={state}
              activeMonth={activeMonth}
              onEditTx={handleEditTx}
              onDuplicateTx={handleDuplicateTx}
              onDeleteTx={handleDeleteTx}
              onBulkDeleteTx={handleBulkDeleteTx}
              onOpenNewTx={handleOpenNewTx}
              onImportCsv={handleImportCsv}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              state={state}
              activeMonth={activeMonth}
              todayStr={todayStr}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              state={state}
              onAddAccount={handleAddAccount}
              onUpdateAccount={handleUpdateAccount}
              onDeleteAccount={handleDeleteAccount}
              onReconcileAccount={handleReconcileAccount}
              onAddHolding={handleAddHolding}
              onUpdateHolding={handleUpdateHolding}
              onDeleteHolding={handleDeleteHolding}
              onAddDebt={handleAddDebt}
              onUpdateDebt={handleUpdateDebt}
              onPayDebt={handlePayDebt}
              onDeleteDebt={handleDeleteDebt}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsBillsView
              state={state}
              activeMonth={activeMonth}
              todayStr={todayStr}
              onContributeGoal={handleContributeGoal}
              onAddGoal={handleAddGoal}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
              onPayBill={handlePayBill}
              onProcessAutoBills={handleProcessAutoBills}
              onAddBill={handleAddBill}
              onUpdateBill={handleUpdateBill}
              onDeleteBill={handleDeleteBill}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              state={state}
              activeMonth={activeMonth}
              todayStr={todayStr}
              onPayBill={(id) => {
                handlePayBill(id);
              }}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView state={state} activeMonth={activeMonth} todayStr={todayStr} />
          )}

          {activeTab === 'calculators' && (
            <CalculatorsView state={state} activeMonth={activeMonth} todayStr={todayStr} />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              onUpdateSettings={handleUpdateSettings}
              onAddCategory={handleAddCategory}
              onUpdateCategory={handleUpdateCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddRule={handleAddRule}
              onUpdateRule={handleUpdateRule}
              onDeleteRule={handleDeleteRule}
              onImportState={(nextState) => {
                setState(nextState);
                setActiveMonth(resolveInitialMonth(nextState));
              }}
              onStartEmpty={() => {
                setState(createEmptyFinanceState());
                setActiveMonth(currentMonthKey);
              }}
              onResetDemo={() => {
                const fresh = createInitialFinanceState();
                fresh.settings.hasCompletedOnboarding = true;
                fresh.settings.hasCompletedTour = true;
                setState(fresh);
                setActiveMonth(REFERENCE_MONTH);
              }}
              onReplayTour={() => {
                setActiveTab('overview');
                handleUpdateSettings({ hasCompletedTour: false });
                setTourOpen(true);
              }}
              onReopenOnboarding={() => {
                setProfileOnboardingOpen(true);
              }}
            />
          )}
          </React.Suspense>
        </main>

        {displayStyle === 'iphone' && (
          <MobileTabBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenMoreMenu={() => setMobileMenuOpen(true)}
          />
        )}
      </div>

      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setPrefillTx(null);
        }}
        accounts={state.accounts}
        categories={state.categories}
        rules={state.rules}
        editingTx={editingTx}
        prefillTx={prefillTx}
        defaultDate={todayStr}
        onSubmit={handleSubmitTx}
      />
      <GuidedTourOverlay
        isOpen={tourOpen}
        onNavigateTab={setActiveTab}
        onFinish={() => {
          setTourOpen(false);
          handleUpdateSettings({ hasCompletedTour: true });
          setActiveTab(state.settings.defaultTab ?? 'overview');
        }}
      />
      <OfflineIndicator />
      </div>
    </HapticProvider>
  );
}
