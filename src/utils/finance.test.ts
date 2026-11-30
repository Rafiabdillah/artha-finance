import test from 'node:test';
import assert from 'node:assert/strict';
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
  calculateGoalMonthlyPace,
  compute503020Breakdown,
  computeAccountSummary,
  computeBudgetStatuses,
  computeCashflowCalendar,
  computeCategoryBreakdown,
  computeMonthlyCashflow,
  computePortfolioSummary,
  exportTransactionsToCSV,
  filterTransactions,
  formatCompactCycleRangeLabel,
  getAllTransactionTags,
  getCurrentMonthKey,
  getCycleDateRange,
  getCycleKeyForDate,
  getDefaultFutureDate,
  getEffectiveDaysElapsed,
  getTodayISODate,
  isDateInCycle,
  parseCsvPreview,
  validateImportState,
} from './finance';
import {
  calcCompoundInterest,
  calcEducationFund,
  calcEmergencyFund,
  calcLoanAmortization,
  calcRetirementPlan,
  calcZakatAndTax,
} from './calculators';
import { createEmptyFinanceState, createInitialFinanceState } from '../data/seedData';

test('computeAccountSummary calculates net worth, liquid cash, investments, and liabilities accurately', () => {
  const state = createInitialFinanceState();
  const summary = computeAccountSummary(state.accounts, state.debts, state.settings.exchangeRates);

  assert.equal(summary.liquidCash, 45150000);
  assert.equal(summary.investments, 68500000);
  assert.equal(summary.liabilities, 11150000);
  assert.equal(summary.totalAssets, 116150000);
  assert.equal(summary.netWorth, 105000000);
});

test('custom payday cycle range includes previous month >= cycleStartDay and current month < cycleStartDay', () => {
  const range = getCycleDateRange('2026-11', 25);
  assert.equal(range.startDate, '2026-10-25');
  assert.equal(range.endDate, '2026-11-24');
  assert.equal(isDateInCycle('2026-10-25', '2026-11', 25), true);
  assert.equal(isDateInCycle('2026-11-24', '2026-11', 25), true);
  assert.equal(isDateInCycle('2026-11-25', '2026-11', 25), false);
});

test('monthly pay cycles support day 31 and clamp short-month start dates', () => {
  const range = getCycleDateRange('2026-02', 31);
  assert.equal(range.startDate, '2026-01-31');
  assert.equal(range.endDate, '2026-02-27');
  assert.equal(range.totalDays, 28);
  assert.equal(getCycleKeyForDate('2026-11-27', 25), '2026-12');
  assert.equal(getCycleKeyForDate('2026-11-20', 25), '2026-11');
});

test('compact cycle labels shorten same-month ranges for narrow headers', () => {
  const cycle = { frequency: 'interval' as const, dayOfMonth: 1, intervalDays: 7, anchorDate: '2026-12-25' };
  assert.equal(formatCompactCycleRangeLabel('2026-10', cycle), '23–29 Okt');
  assert.equal(formatCompactCycleRangeLabel('2026-11', 25), '25 Okt – 24 Nov');
});

test('interval pay cycles select the active period and resolve dates to their ending month', () => {
  const cycle = { frequency: 'interval' as const, dayOfMonth: 1, intervalDays: 7, anchorDate: '2026-11-01' };
  assert.deepEqual(getCycleDateRange('2026-11', cycle, '2026-11-30'), { startDate: '2026-11-29', endDate: '2026-12-05', totalDays: 7 });
  assert.deepEqual(getCycleDateRange('2026-11', cycle, '2026-11-15'), { startDate: '2026-11-15', endDate: '2026-11-21', totalDays: 7 });
  assert.equal(getCycleKeyForDate('2026-11-28', cycle), '2026-11');
  assert.equal(getCycleKeyForDate('2026-11-29', cycle), '2026-12');
});

test('split transactions validate exact sum and distribute across category breakdowns and budgets', () => {
  const state = createInitialFinanceState();

  const badSplit = applyAddTransaction(state, {
    type: 'expense',
    amount: 500000,
    date: '2026-11-27',
    categoryId: 'cat_makanan',
    accountId: 'acc_bca',
    merchant: 'Supermarket Split',
    note: '',
    splits: [
      { categoryId: 'cat_makanan', amount: 300000 },
      { categoryId: 'cat_belanja', amount: 100000 }, // 400k != 500k
    ],
  });
  assert.equal(badSplit.ok, false);

  const okSplit = applyAddTransaction(state, {
    type: 'expense',
    amount: 500000,
    date: '2026-11-27',
    categoryId: 'cat_makanan',
    accountId: 'acc_bca',
    merchant: 'Supermarket Split',
    note: '',
    tags: ['belanja-bulanan'],
    splits: [
      { categoryId: 'cat_makanan', amount: 300000 },
      { categoryId: 'cat_belanja', amount: 200000 },
    ],
  });
  assert.equal(okSplit.ok, true);

  const beforeBreakdown = computeCategoryBreakdown(state.transactions, state.categories, '2026-11', 'expense');
  const afterBreakdown = computeCategoryBreakdown(okSplit.state!.transactions, state.categories, '2026-11', 'expense');
  const foodBefore = beforeBreakdown.find((c) => c.categoryId === 'cat_makanan')!.amount;
  const foodAfter = afterBreakdown.find((c) => c.categoryId === 'cat_makanan')!.amount;
  assert.equal(foodAfter - foodBefore, 300000);
});

test('applyReconcileAccount adjusts balance to exact actual value and logs reconciliation transaction', () => {
  const state = createInitialFinanceState();
  const res = applyReconcileAccount(state, 'acc_bca', 29000000, '2026-11-27');
  assert.equal(res.ok, true);
  assert.equal(res.state!.accounts.find((a) => a.id === 'acc_bca')!.balance, 29000000);
  assert.equal(res.state!.transactions[0].merchant, 'Penyesuaian Saldo (BCA Tahapan)');
});

test('CSV import parses rows, auto-categorizes by keyword rules, and skips duplicates', () => {
  const state = createInitialFinanceState();
  const csv = [
    'Tanggal,Tipe,Keterangan,Nominal,Catatan',
    '2026-11-27,Pengeluaran,Kopi Kenangan & Sarapan,78000,Duplikat',
    '2026-11-27,Pengeluaran,Starbucks Reserve GI,95000,Meeting',
    '2026-11-26,Pemasukan,Dividen Kupon Obligasi,500000,Kupon',
  ].join('\n');

  const preview = parseCsvPreview(csv, state, 'acc_bca');
  assert.equal(preview.length, 3);
  assert.equal(preview[0].isDuplicate, false);
  assert.equal(preview[1].isDuplicate, false);
  assert.equal(preview[1].categoryId, 'cat_makanan');
  assert.equal(preview[2].categoryId, 'cat_dividen');

  const initialBca = state.accounts.find((a) => a.id === 'acc_bca')!.balance;
  const imported = applyImportTransactions(state, preview, true);
  assert.equal(imported.importedCount, 3);
  assert.equal(imported.state.accounts.find((a) => a.id === 'acc_bca')!.balance, initialBca - 78000 - 95000 + 500000);
});

test('CSV transfer round-trip preserves both accounts and rejects unresolved targets', () => {
  const state = createInitialFinanceState();
  const transfer = applyAddTransaction(state, {
    type: 'transfer',
    amount: 125000,
    date: '2026-11-28',
    categoryId: 'cat_transfer',
    accountId: 'acc_bca',
    toAccountId: 'acc_gopay',
    merchant: 'Transfer antar rekening',
    note: '',
  });
  assert.equal(transfer.ok, true);

  const csv = exportTransactionsToCSV([transfer.state!.transactions[0]], state.accounts, state.categories);
  const preview = parseCsvPreview(csv, state, 'acc_bca');
  assert.equal(preview.length, 1);
  assert.equal(preview[0].type, 'transfer');
  assert.equal(preview[0].accountId, 'acc_bca');
  assert.equal(preview[0].toAccountId, 'acc_gopay');

  const imported = applyImportTransactions(state, preview);
  assert.equal(imported.importedCount, 1);
  assert.equal(
    imported.state.accounts.find((a) => a.id === 'acc_bca')!.balance,
    transfer.state!.accounts.find((a) => a.id === 'acc_bca')!.balance
  );
  assert.equal(
    imported.state.accounts.find((a) => a.id === 'acc_gopay')!.balance,
    transfer.state!.accounts.find((a) => a.id === 'acc_gopay')!.balance
  );

  const unresolved = csv.replace('GoPay & QRIS', 'Rekening Tidak Dikenal');
  assert.equal(parseCsvPreview(unresolved, state, 'acc_bca').length, 0);
});

test('CSV duplicate detection includes account identity and export neutralizes spreadsheet formulas', () => {
  const state = createInitialFinanceState();
  const csv = [
    'Tanggal,Tipe,Keterangan,Nominal,Catatan',
    '2026-11-27,Pengeluaran,"=HYPERLINK(""https://example.com"",""Klik"")",25000,@SUM(A1)',
  ].join('\n');
  const bcaRows = parseCsvPreview(csv, state, 'acc_bca');
  const gopayRows = parseCsvPreview(csv, state, 'acc_gopay');
  assert.equal(bcaRows[0].isDuplicate, false);
  assert.equal(gopayRows[0].isDuplicate, false);

  const added = applyAddTransaction(state, {
    type: 'expense', amount: 25000, date: '2026-11-27', categoryId: 'cat_makanan',
    accountId: 'acc_bca', merchant: '=HYPERLINK("https://example.com","Klik")', note: '@SUM(A1)',
  });
  assert.equal(added.ok, true);
  assert.equal(parseCsvPreview(csv, added.state!, 'acc_bca')[0].isDuplicate, true);
  const exported = exportTransactionsToCSV([added.state!.transactions[0]], state.accounts, state.categories);
  assert.ok(exported.includes("'=HYPERLINK"));
  assert.ok(exported.includes("'@SUM"));
});

test('transaction creation and updates reject invalid dates, categories, and split references', () => {
  const state = createInitialFinanceState();
  const input = {
    type: 'expense' as const, amount: 100000, date: '2026-02-31', categoryId: 'cat_makanan',
    accountId: 'acc_bca', merchant: 'Tanggal tidak valid', note: '',
  };
  assert.equal(applyAddTransaction(state, input).ok, false);
  const added = applyAddTransaction(state, { ...input, date: '2026-11-27' });
  assert.equal(added.ok, true);
  assert.equal(applyUpdateTransaction(added.state!, added.state!.transactions[0].id, {
    ...input, date: '2026-11-28', categoryId: 'cat_gaji',
  }).ok, false);
  assert.equal(applyUpdateTransaction(added.state!, added.state!.transactions[0].id, {
    ...input, date: '2026-11-28', splits: [{ categoryId: 'cat_hilang', amount: 100000 }],
  }).ok, false);
});

test('CSV parser handles quoted newlines, invalid dates, and duplicates within one file', () => {
  const state = createInitialFinanceState();
  const csv = [
    'Tanggal,Tipe,Keterangan,Nominal,Catatan',
    '2026-12-01,Pengeluaran,Kopi dengan catatan,25000,"Baris pertama\nbaris kedua"',
    '2026-12-01,Pengeluaran,Kopi dengan catatan,25000,Duplikat file',
    '2026-02-31,Pengeluaran,Tanggal tidak valid,10000,Harus dilewati',
  ].join('\n');
  const preview = parseCsvPreview(csv, state, 'acc_bca');
  assert.equal(preview.length, 2);
  assert.equal(preview[0].note, 'Baris pertama\nbaris kedua');
  assert.equal(preview[0].isDuplicate, false);
  assert.equal(preview[1].isDuplicate, true);
  assert.equal(applyImportTransactions(state, preview).importedCount, 1);
});

test('applyAddTransaction, applyUpdateTransaction, and applyDeleteTransaction reconcile balances cleanly', () => {
  const state = createInitialFinanceState();
  const initialBca = state.accounts.find((a) => a.id === 'acc_bca')!.balance;
  const initialGopay = state.accounts.find((a) => a.id === 'acc_gopay')!.balance;

  const addRes = applyAddTransaction(
    state,
    {
      type: 'expense',
      amount: 150000,
      date: '2026-11-27',
      categoryId: 'cat_makanan',
      accountId: 'acc_bca',
      merchant: 'Makan Siang',
      note: 'Testing',
    },
    'tx_test_1'
  );
  assert.equal(addRes.ok, true);
  const s1 = addRes.state!;
  assert.equal(s1.accounts.find((a) => a.id === 'acc_bca')!.balance, initialBca - 150000);

  const updRes = applyUpdateTransaction(s1, 'tx_test_1', {
    type: 'transfer',
    amount: 300000,
    date: '2026-11-27',
    categoryId: 'cat_transfer',
    accountId: 'acc_bca',
    toAccountId: 'acc_gopay',
    merchant: 'Top Up GoPay',
    note: 'Updated',
  });
  assert.equal(updRes.ok, true);
  const s2 = updRes.state!;
  assert.equal(s2.accounts.find((a) => a.id === 'acc_bca')!.balance, initialBca - 300000);
  assert.equal(s2.accounts.find((a) => a.id === 'acc_gopay')!.balance, initialGopay + 300000);

  const delRes = applyDeleteTransaction(s2, 'tx_test_1');
  assert.equal(delRes.ok, true);
  const s3 = delRes.state!;
  assert.equal(s3.accounts.find((a) => a.id === 'acc_bca')!.balance, initialBca);
  assert.equal(s3.accounts.find((a) => a.id === 'acc_gopay')!.balance, initialGopay);
});

test('same-account goal contributions earmark savings without creating a false transaction', () => {
  const state = createInitialFinanceState();
  const goal = state.goals.find((item) => item.accountId === 'acc_bca')!;
  const balance = state.accounts.find((account) => account.id === 'acc_bca')!.balance;
  const result = applyContributeGoal(state, goal.id, 500000, 'acc_bca', '2026-11-27');

  assert.equal(result.ok, true);
  assert.equal(result.state!.transactions.length, state.transactions.length);
  assert.equal(result.state!.accounts.find((account) => account.id === 'acc_bca')!.balance, balance);
  assert.equal(result.state!.goals.find((item) => item.id === goal.id)!.currentAmount, goal.currentAmount + 500000);
});

test('generated transactions link to their sources and deletion reverses source progress', () => {
  const state = createInitialFinanceState();
  const goal = state.goals[0];
  const goalResult = applyContributeGoal(state, goal.id, 1000000, 'acc_bca', '2026-11-27');
  const goalTx = goalResult.state!.transactions[0];
  assert.equal(goalTx.sourceType, 'goal');
  assert.equal(goalTx.sourceId, goal.id);
  assert.equal(applyUpdateTransaction(goalResult.state!, goalTx.id, {
    type: 'expense', amount: 1000000, date: '2026-11-27', categoryId: 'cat_makanan',
    accountId: 'acc_bca', merchant: 'Ubah langsung', note: '',
  }).ok, false);
  const goalDeleted = applyDeleteTransaction(goalResult.state!, goalTx.id);
  assert.equal(goalDeleted.state!.goals.find((item) => item.id === goal.id)!.currentAmount, goal.currentAmount);
  assert.equal(goalDeleted.state!.accounts.find((account) => account.id === 'acc_bca')!.balance,
    state.accounts.find((account) => account.id === 'acc_bca')!.balance);

  const bill = state.bills.find((item) => item.id === 'bill_internet')!;
  const billResult = applyPayBill(state, bill.id, '2026-11-28');
  const billTx = billResult.state!.transactions[0];
  assert.equal(billTx.sourceType, 'bill');
  assert.equal(billTx.sourceId, bill.id);
  const billDeleted = applyDeleteTransaction(billResult.state!, billTx.id);
  assert.equal(billDeleted.state!.bills.find((item) => item.id === bill.id)!.lastPaidMonth, undefined);

  const debt = state.debts.find((item) => item.type === 'payable')!;
  const debtResult = applyRecordDebtPayment(state, debt.id, 500000, debt.accountId, '2026-11-27');
  const debtTx = debtResult.state!.transactions[0];
  assert.equal(debtTx.sourceType, 'debt');
  assert.equal(debtTx.sourceId, debt.id);
  const debtDeleted = applyDeleteTransaction(debtResult.state!, debtTx.id);
  assert.equal(debtDeleted.state!.debts.find((item) => item.id === debt.id)!.paidAmount, debt.paidAmount);
});

test('system transfer category cannot be deleted and import validates generated source metadata', () => {
  const state = createInitialFinanceState();
  assert.equal(applyDeleteCategory(state, 'cat_transfer').ok, false);

  const goalResult = applyContributeGoal(state, state.goals[0].id, 1000000, 'acc_bca', '2026-11-27');
  assert.equal(validateImportState(goalResult.state), true);
  const missingSource = JSON.parse(JSON.stringify(goalResult.state));
  missingSource.transactions[0].sourceId = 'goal_missing';
  assert.equal(validateImportState(missingSource), false);
  const partialSource = JSON.parse(JSON.stringify(goalResult.state));
  delete partialSource.transactions[0].sourceType;
  assert.equal(validateImportState(partialSource), false);
});

test('goals, bills, auto-pay, debts, portfolio summary, and cashflow calendar compute accurately', () => {
  const state = createInitialFinanceState();
  const goal = state.goals[0];
  const resGoal = applyContributeGoal(state, goal.id, 1000000, 'acc_bca', '2026-11-27');
  assert.equal(resGoal.ok, true);
  assert.equal(resGoal.state!.goals.find((g) => g.id === goal.id)!.currentAmount, goal.currentAmount + 1000000);

  const unpaidBill = state.bills.find((b) => b.lastPaidMonth !== '2026-11')!;
  const payRes = applyPayBill(state, unpaidBill.id, '2026-11-27');
  assert.equal(payRes.ok, true);
  assert.equal(applyPayBill(payRes.state!, unpaidBill.id, '2026-11-28').ok, false);

  const autoRes = applyProcessDueAutoBills(state, '2026-11', 30);
  assert.equal(autoRes.processedCount, 2); // Biznet (28) + Asuransi (30)

  const payable = state.debts.find((d) => d.type === 'payable')!;
  const debtRes = applyRecordDebtPayment(state, payable.id, 1000000, payable.accountId, '2026-11-27');
  assert.equal(debtRes.ok, true);

  const portfolio = computePortfolioSummary(state.holdings);
  assert.ok(portfolio.totalMarketValue > portfolio.totalCostBasis);
  assert.ok(portfolio.unrealizedPnL > 0);

  const calendar = computeCashflowCalendar(state, '2026-11');
  assert.equal(calendar.days.length, 30);
  assert.ok(calendar.projectedEndBalance < calendar.currentLiquidCash);
});

test('yearly bills run only in their due month and clamp day to month length', () => {
  const state = createInitialFinanceState();
  const yearly = {
    ...state,
    bills: [{
      id: 'yearly_test',
      name: 'Asuransi Tahunan',
      amount: 500000,
      categoryId: 'cat_tagihan',
      accountId: 'acc_bca',
      dueDay: 31,
      dueMonth: 2,
      frequency: 'yearly' as const,
      lastPaidMonth: '2026-02',
      autoPay: true,
    }],
  };

  assert.equal(applyProcessDueAutoBills(yearly, '2026-11', 30).processedCount, 0);
  assert.equal(applyPayBill(yearly, 'yearly_test', '2026-11-30').ok, false);
  const due = applyProcessDueAutoBills(yearly, '2027-02', 28);
  assert.equal(due.processedCount, 1);
  assert.equal(due.state.transactions[0].date, '2027-02-28');
  assert.equal(due.state.bills[0].lastPaidMonth, '2027-02');
  assert.equal(computeCashflowCalendar(yearly, '2026-11').scheduledUnpaidTotal, 0);
  assert.equal(computeCashflowCalendar(yearly, '2027-02').scheduledUnpaidTotal, 500000);
});

test('all 6 financial calculators return accurate mathematical results', () => {
  const ef = calcEmergencyFund({
    monthlyEssentialExpense: 8_000_000,
    status: 'married',
    dependentsCount: 0,
    currentEmergencyFund: 24_000_000,
    monthlySavingContribution: 3_000_000,
  });
  assert.equal(ef.recommendedMonths, 6);
  assert.equal(ef.targetFund, 48_000_000);
  assert.equal(ef.gap, 24_000_000);
  assert.equal(ef.monthsToGoal, 8);

  const ci = calcCompoundInterest({
    initialPrincipal: 10_000_000,
    monthlyContribution: 2_000_000,
    annualReturnPct: 10,
    annualInflationPct: 4,
    years: 10,
  });
  assert.equal(ci.schedule.length, 10);
  assert.ok(ci.finalNominal > ci.totalPrincipal);
  assert.ok(ci.finalReal < ci.finalNominal);

  const kpr = calcLoanAmortization({
    assetPrice: 1_000_000_000,
    downPaymentPct: 20,
    annualInterestPct: 7.5,
    tenureYears: 15,
    monthlyIncome: 25_000_000,
  });
  assert.equal(kpr.loanPrincipal, 800_000_000);
  assert.equal(kpr.schedule.length, 15);
  assert.equal(kpr.schedule[14].remainingBalance, 0);

  const ret = calcRetirementPlan({
    currentAge: 28,
    retirementAge: 55,
    currentMonthlyExpense: 8_000_000,
    currentSavings: 50_000_000,
    annualReturnPct: 10,
    annualInflationPct: 4,
    safeWithdrawalRatePct: 4,
  });
  assert.equal(ret.yearsToRetire, 27);
  assert.ok(ret.targetCorpus > 0);
  assert.ok(ret.requiredMonthlyInvestment > 0);

  const edu = calcEducationFund({
    currentCost: 150_000_000,
    yearsUntilEntry: 10,
    educationInflationPct: 8,
    expectedReturnPct: 10,
    existingFund: 20_000_000,
  });
  assert.ok(edu.futureCost > 150_000_000);
  assert.ok(edu.requiredMonthlySaving > 0);

  const zt = calcZakatAndTax({
    monthlyGrossIncome: 20_000_000,
    goldPricePerGram: 1_450_000,
    netWealthAssets: 150_000_000,
    ptkpStatus: 'TK/0',
  });
  assert.equal(zt.isZakatIncomeObligatory, true);
  assert.equal(zt.zakatIncomeMonthly, 500_000);
  assert.equal(zt.isZakatMaalObligatory, true);
  assert.ok(zt.estimatedAnnualPph21 > 0);
});

test('filterTransactions, budget statuses, 50/30/20, goal pace, and CSV export remain consistent', () => {
  const state = createInitialFinanceState();
  const cf = computeMonthlyCashflow(state.transactions, '2026-11', 27);
  assert.ok(cf.income > 0 && cf.expense > 0);
  const budgets = computeBudgetStatuses(state.budgets, state.transactions, state.categories, '2026-11', 27);
  assert.ok(budgets.length >= 4);
  const alloc = compute503020Breakdown(state.transactions, state.categories, '2026-11');
  assert.ok(alloc.needsPct + alloc.wantsPct + alloc.savingsPct >= 99);
  assert.ok(calculateGoalMonthlyPace(state.goals[0], '2026-11-27') > 0);

  const filtered = filterTransactions(
    state.transactions,
    {
      search: 'gaji',
      type: 'all',
      categoryId: 'all',
      accountId: 'all',
      monthKey: '2026-11',
      sortBy: 'newest',
    },
    state.categories
  );
  assert.ok(filtered.length >= 1);
  assert.ok(exportTransactionsToCSV(filtered, state.accounts, state.categories).includes('Tanggal,Tipe'));
});

test('custom budget warning threshold, tag filtering, bulk delete, category/rule updates, and empty workspace validation', () => {
  const state = createInitialFinanceState();

  // Custom warning threshold: belanja is ~104.5% (over), makanan ~82.7% (warning at 80, safe at 90)
  const warnAt80 = computeBudgetStatuses(state.budgets, state.transactions, state.categories, '2026-11', 27, 1, 80);
  const warnAt90 = computeBudgetStatuses(state.budgets, state.transactions, state.categories, '2026-11', 27, 1, 90);
  const food80 = warnAt80.find((b) => b.categoryId === 'cat_makanan')!;
  const food90 = warnAt90.find((b) => b.categoryId === 'cat_makanan')!;
  assert.equal(food80.status, 'warning');
  assert.equal(food90.status, 'safe');

  // Tags extraction and filter
  const tags = getAllTransactionTags(state.transactions);
  assert.ok(tags.includes('komuter'));
  const tagged = filterTransactions(
    state.transactions,
    {
      search: '',
      type: 'all',
      categoryId: 'all',
      accountId: 'all',
      monthKey: 'all',
      tag: 'komuter',
      sortBy: 'newest',
    },
    state.categories
  );
  assert.equal(tagged.length, 1);
  assert.equal(tagged[0].id, 'tx_nov_04');

  // Update & safe delete category reassigns transactions/budgets/rules
  const updCat = applyUpdateCategory(state, 'cat_hiburan', { name: 'Hiburan Digital', group: 'wants' });
  assert.equal(updCat.ok, true);
  assert.equal(updCat.state!.categories.find((c) => c.id === 'cat_hiburan')!.name, 'Hiburan Digital');

  const delCat = applyDeleteCategory(updCat.state!, 'cat_hiburan');
  assert.equal(delCat.ok, true);
  assert.equal(delCat.state!.budgets.some((b) => b.categoryId === 'cat_hiburan'), false);
  assert.equal(delCat.state!.transactions.some((t) => t.categoryId === 'cat_hiburan'), false);
  assert.equal(delCat.state!.rules.some((r) => r.categoryId === 'cat_hiburan'), false);

  // Update rule
  const updRule = applyUpdateRule(state, 'rule_1', { keyword: 'kopi,matcha', categoryId: 'cat_makanan' });
  assert.equal(updRule.ok, true);
  assert.equal(updRule.state!.rules.find((r) => r.id === 'rule_1')!.keyword, 'kopi,matcha');

  // Bulk delete reverts balances cleanly
  const bcaInitial = state.accounts.find((a) => a.id === 'acc_bca')!.balance;
  const gopayInitial = state.accounts.find((a) => a.id === 'acc_gopay')!.balance;
  const bulkRes = applyBulkDeleteTransactions(state, ['tx_nov_02', 'tx_nov_09']); // 78k gopay + 890k bca
  assert.equal(bulkRes.ok, true);
  assert.equal(bulkRes.state!.accounts.find((a) => a.id === 'acc_gopay')!.balance, gopayInitial + 78000);
  assert.equal(bulkRes.state!.accounts.find((a) => a.id === 'acc_bca')!.balance, bcaInitial + 890000);

  // Empty state & legacy import backfill
  const empty = createEmptyFinanceState();
  assert.equal(empty.transactions.length, 0);
  assert.equal(empty.accounts.length, 2);
  assert.equal(validateImportState(empty), true);

  const legacyClone = JSON.parse(JSON.stringify(empty));
  delete legacyClone.holdings;
  delete legacyClone.rules;
  delete legacyClone.settings.exchangeRates;
  delete legacyClone.settings.budgetAlertThresholdPct;
  delete legacyClone.settings.savingsTargetPct;
  delete legacyClone.settings.displayStyle;
  delete legacyClone.settings.ambientPalette;
  legacyClone.settings.theme = 'unknown';
  legacyClone.settings.cycleStartDay = 99;
  delete legacyClone.settings.payCycle;
  legacyClone.settings.userAvatar = '/src/assets/images/avatar_finance_profile_1795785466757.jpg';
  delete legacyClone.settings.isSampleData;
  assert.equal(validateImportState(legacyClone), true);
  assert.equal(legacyClone.settings.cycleStartDay, 31);
  assert.equal(legacyClone.settings.payCycle?.dayOfMonth, 31);
  assert.equal(legacyClone.settings.budgetAlertThresholdPct, 80);
  assert.equal(legacyClone.settings.savingsTargetPct, 20);
  assert.equal(legacyClone.settings.theme, 'light');
  assert.equal(legacyClone.settings.displayStyle, 'iphone');
  assert.equal(legacyClone.settings.ambientPalette, 'emerald');
  assert.equal(legacyClone.settings.userAvatar, '/images/avatar-default.jpg');
  assert.equal(legacyClone.settings.isSampleData, false);
});

test('backup validation rejects malformed records and orphan references while migrating legacy bills and transfers', () => {
  const seed = createInitialFinanceState();
  assert.equal(validateImportState(seed), true);

  const malformedCases: Array<(state: any) => void> = [
    (state) => { state.accounts = [null]; },
    (state) => { state.accounts[1].id = state.accounts[0].id; },
    (state) => { state.transactions[0].accountId = 'missing-account'; },
    (state) => { state.transactions[0].amount = -1; },
    (state) => { state.transactions[0].date = '2026-02-31'; },
    (state) => { state.transactions[0].type = 'expense'; state.transactions[0].categoryId = 'cat_gaji'; },
    (state) => { state.goals[0].accountId = 'missing-account'; },
    (state) => { state.bills[0].dueDay = 32; },
    (state) => { state.debts[0].paidAmount = state.debts[0].totalAmount + 1; },
    (state) => { state.holdings[0].accountId = 'missing-account'; },
  ];
  for (const mutate of malformedCases) {
    const candidate = structuredClone(seed);
    mutate(candidate);
    assert.equal(validateImportState(candidate), false);
  }

  const legacy = structuredClone(seed);
  legacy.categories = legacy.categories.filter((category: { id: string }) => category.id !== 'cat_transfer');
  const yearly = legacy.bills.find((bill: { frequency: string }) => bill.frequency === 'yearly');
  if (yearly) delete yearly.dueMonth;
  delete legacy.settings.hasCompletedOnboarding;
  delete legacy.settings.hasCompletedTour;
  assert.equal(validateImportState(legacy), true);
  assert.ok(legacy.categories.some((category: { id: string }) => category.id === 'cat_transfer'));
  assert.equal(legacy.settings.hasCompletedOnboarding, true);
  assert.equal(legacy.settings.hasCompletedTour, true);
  if (yearly) assert.equal(yearly.dueMonth, 1);
});

test('reconciliation and debt payments use available fallback categories in custom workspaces', () => {
  const custom = createEmptyFinanceState();
  custom.categories = custom.categories.filter((category) => category.type === 'income' || category.id === 'cat_makanan');
  const reconciled = applyReconcileAccount(custom, 'acc_utama', -125000, '2026-11-30');
  assert.equal(reconciled.ok, true);
  assert.equal(reconciled.state!.transactions[0].categoryId, 'cat_makanan');

  custom.debts = [{
    id: 'debt_custom', personOrEntity: 'Rekan', type: 'payable', totalAmount: 500000,
    paidAmount: 0, dueDate: '2026-12-31', note: '', accountId: 'acc_utama',
  }];
  const paid = applyRecordDebtPayment(custom, 'debt_custom', 100000, 'acc_utama', '2026-11-30');
  assert.equal(paid.ok, true);
  assert.equal(paid.state!.transactions[0].categoryId, 'cat_makanan');
});

test('runtime date helpers and effective days elapsed compute accurately without hardcoded dates', () => {
  const sampleNow = new Date(2027, 2, 15, 10, 30, 0); // 2027-03-15
  assert.equal(getTodayISODate(sampleNow), '2027-03-15');
  assert.equal(getCurrentMonthKey(sampleNow), '2027-03');
  assert.equal(getDefaultFutureDate(6, sampleNow), '2027-09-15');

  // Cycle starting on 1st: mid-month, past month, future month
  assert.equal(getEffectiveDaysElapsed('2026-11', '2026-11-15', 1), 15);
  assert.equal(getEffectiveDaysElapsed('2026-11', '2026-12-05', 1), 30);
  assert.equal(getEffectiveDaysElapsed('2026-12', '2026-11-15', 1), 1);

  // Custom payday cycle starting on 25th (2026-10-25 .. 2026-11-24 = 31 days)
  assert.equal(getEffectiveDaysElapsed('2026-11', '2026-10-28', 25), 4);
  assert.equal(getEffectiveDaysElapsed('2026-11', '2026-11-24', 25), 31);
});
