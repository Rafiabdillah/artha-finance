export type HouseholdStatus = 'single' | 'married' | 'dependents';

export interface EmergencyFundResult {
  recommendedMonths: number;
  targetFund: number;
  gap: number;
  monthsToGoal: number;
  progressPct: number;
}

export function calcEmergencyFund(params: {
  monthlyEssentialExpense: number;
  status: HouseholdStatus;
  dependentsCount: number;
  currentEmergencyFund: number;
  monthlySavingContribution: number;
}): EmergencyFundResult {
  const baseMonths = params.status === 'single' ? 3 : params.status === 'married' ? 6 : 9;
  const extraMonths = params.status === 'dependents' ? Math.min(6, Math.max(0, params.dependentsCount) * 1.5) : 0;
  const recommendedMonths = Math.min(12, Math.round(baseMonths + extraMonths));
  const targetFund = Math.max(0, Math.round(params.monthlyEssentialExpense * recommendedMonths));
  const current = Math.max(0, params.currentEmergencyFund);
  const gap = Math.max(0, targetFund - current);
  const monthsToGoal =
    gap === 0
      ? 0
      : params.monthlySavingContribution > 0
      ? Math.ceil(gap / params.monthlySavingContribution)
      : Infinity;
  const progressPct = targetFund > 0 ? Math.min(100, Math.round((current / targetFund) * 1000) / 10) : 100;

  return {
    recommendedMonths,
    targetFund,
    gap,
    monthsToGoal,
    progressPct,
  };
}

export interface CompoundYearPoint {
  year: number;
  principal: number;
  interest: number;
  totalNominal: number;
  totalReal: number;
}

export interface CompoundInterestResult {
  finalNominal: number;
  finalReal: number;
  totalPrincipal: number;
  totalInterest: number;
  schedule: CompoundYearPoint[];
}

export function calcCompoundInterest(params: {
  initialPrincipal: number;
  monthlyContribution: number;
  annualReturnPct: number;
  annualInflationPct: number;
  years: number;
}): CompoundInterestResult {
  const years = Math.max(1, Math.min(50, Math.round(params.years)));
  const monthlyRate = params.annualReturnPct / 100 / 12;
  const inflationRate = params.annualInflationPct / 100;

  let balance = Math.max(0, params.initialPrincipal);
  let principal = Math.max(0, params.initialPrincipal);
  const schedule: CompoundYearPoint[] = [];

  for (let y = 1; y <= years; y += 1) {
    for (let m = 0; m < 12; m += 1) {
      balance = balance * (1 + monthlyRate) + Math.max(0, params.monthlyContribution);
      principal += Math.max(0, params.monthlyContribution);
    }
    const realFactor = Math.pow(1 + inflationRate, y);
    const totalNominal = Math.round(balance);
    const totalReal = Math.round(balance / realFactor);
    schedule.push({
      year: y,
      principal: Math.round(principal),
      interest: Math.max(0, totalNominal - Math.round(principal)),
      totalNominal,
      totalReal,
    });
  }

  const last = schedule[schedule.length - 1];
  return {
    finalNominal: last.totalNominal,
    finalReal: last.totalReal,
    totalPrincipal: last.principal,
    totalInterest: last.interest,
    schedule,
  };
}

export interface LoanYearRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
}

export interface LoanAmortizationResult {
  loanPrincipal: number;
  monthlyPayment: number;
  totalPayment: number;
  totalInterest: number;
  dsrPct: number;
  dsrStatus: 'safe' | 'caution' | 'risk';
  schedule: LoanYearRow[];
}

export function calcLoanAmortization(params: {
  assetPrice: number;
  downPaymentPct: number;
  annualInterestPct: number;
  tenureYears: number;
  monthlyIncome: number;
}): LoanAmortizationResult {
  const dpAmount = Math.max(0, params.assetPrice) * (Math.min(99, Math.max(0, params.downPaymentPct)) / 100);
  const loanPrincipal = Math.max(0, Math.round(params.assetPrice - dpAmount));
  const years = Math.max(1, Math.min(40, Math.round(params.tenureYears)));
  const totalMonths = years * 12;
  const r = Math.max(0, params.annualInterestPct) / 100 / 12;

  const monthlyPayment =
    loanPrincipal === 0
      ? 0
      : r === 0
      ? loanPrincipal / totalMonths
      : (loanPrincipal * r * Math.pow(1 + r, totalMonths)) / (Math.pow(1 + r, totalMonths) - 1);

  const schedule: LoanYearRow[] = [];
  let balance = loanPrincipal;

  for (let y = 1; y <= years; y += 1) {
    let yearPrincipal = 0;
    let yearInterest = 0;
    for (let m = 0; m < 12; m += 1) {
      if (balance <= 0) break;
      const interest = balance * r;
      const principal = Math.min(balance, monthlyPayment - interest);
      balance = Math.max(0, balance - principal);
      yearInterest += interest;
      yearPrincipal += principal;
    }
    schedule.push({
      year: y,
      principalPaid: Math.round(yearPrincipal),
      interestPaid: Math.round(yearInterest),
      remainingBalance: Math.round(balance),
    });
  }

  const roundedMonthly = Math.round(monthlyPayment);
  const totalPayment = roundedMonthly * totalMonths;
  const totalInterest = Math.max(0, totalPayment - loanPrincipal);
  const dsrPct =
    params.monthlyIncome > 0 ? Math.round((roundedMonthly / params.monthlyIncome) * 1000) / 10 : 0;
  const dsrStatus = dsrPct <= 30 ? 'safe' : dsrPct <= 40 ? 'caution' : 'risk';

  return {
    loanPrincipal,
    monthlyPayment: roundedMonthly,
    totalPayment,
    totalInterest,
    dsrPct,
    dsrStatus,
    schedule,
  };
}

export interface RetirementResult {
  yearsToRetire: number;
  futureMonthlyExpense: number;
  targetCorpus: number;
  projectedExistingSavings: number;
  requiredMonthlyInvestment: number;
}

export function calcRetirementPlan(params: {
  currentAge: number;
  retirementAge: number;
  currentMonthlyExpense: number;
  currentSavings: number;
  annualReturnPct: number;
  annualInflationPct: number;
  safeWithdrawalRatePct: number; // default 4%
}): RetirementResult {
  const yearsToRetire = Math.max(1, params.retirementAge - params.currentAge);
  const inflation = params.annualInflationPct / 100;
  const annualReturn = params.annualReturnPct / 100;
  const swr = Math.max(2, params.safeWithdrawalRatePct) / 100;

  const futureMonthlyExpense = Math.round(
    params.currentMonthlyExpense * Math.pow(1 + inflation, yearsToRetire)
  );
  const targetCorpus = Math.round((futureMonthlyExpense * 12) / swr);
  const projectedExistingSavings = Math.round(
    params.currentSavings * Math.pow(1 + annualReturn, yearsToRetire)
  );
  const shortfall = Math.max(0, targetCorpus - projectedExistingSavings);

  const months = yearsToRetire * 12;
  const r = annualReturn / 12;
  let requiredMonthlyInvestment = 0;
  if (shortfall > 0) {
    requiredMonthlyInvestment =
      r === 0
        ? Math.ceil(shortfall / months)
        : Math.ceil((shortfall * r) / (Math.pow(1 + r, months) - 1));
  }

  return {
    yearsToRetire,
    futureMonthlyExpense,
    targetCorpus,
    projectedExistingSavings,
    requiredMonthlyInvestment,
  };
}

export interface EducationFundResult {
  futureCost: number;
  projectedExisting: number;
  shortfall: number;
  requiredMonthlySaving: number;
}

export function calcEducationFund(params: {
  currentCost: number;
  yearsUntilEntry: number;
  educationInflationPct: number;
  expectedReturnPct: number;
  existingFund: number;
}): EducationFundResult {
  const years = Math.max(1, params.yearsUntilEntry);
  const futureCost = Math.round(
    params.currentCost * Math.pow(1 + params.educationInflationPct / 100, years)
  );
  const projectedExisting = Math.round(
    params.existingFund * Math.pow(1 + params.expectedReturnPct / 100, years)
  );
  const shortfall = Math.max(0, futureCost - projectedExisting);
  const months = years * 12;
  const r = params.expectedReturnPct / 100 / 12;
  const requiredMonthlySaving =
    shortfall === 0
      ? 0
      : r === 0
      ? Math.ceil(shortfall / months)
      : Math.ceil((shortfall * r) / (Math.pow(1 + r, months) - 1));

  return {
    futureCost,
    projectedExisting,
    shortfall,
    requiredMonthlySaving,
  };
}

export interface ZakatAndTaxResult {
  nisabMonthly: number;
  nisabYearly: number;
  isZakatIncomeObligatory: boolean;
  zakatIncomeMonthly: number;
  isZakatMaalObligatory: boolean;
  zakatMaalYearly: number;
  annualGrossIncome: number;
  ptkpAnnual: number;
  pkpAnnual: number;
  estimatedAnnualPph21: number;
  estimatedMonthlyPph21: number;
  effectiveTaxRatePct: number;
}

export function calcZakatAndTax(params: {
  monthlyGrossIncome: number;
  goldPricePerGram: number; // e.g., 1450000
  netWealthAssets: number;
  ptkpStatus: 'TK/0' | 'K/0' | 'K/1' | 'K/2' | 'K/3';
}): ZakatAndTaxResult {
  const nisabYearly = Math.round(85 * params.goldPricePerGram);
  const nisabMonthly = Math.round(nisabYearly / 12);

  const isZakatIncomeObligatory = params.monthlyGrossIncome >= nisabMonthly;
  const zakatIncomeMonthly = isZakatIncomeObligatory
    ? Math.round(params.monthlyGrossIncome * 0.025)
    : 0;

  const isZakatMaalObligatory = params.netWealthAssets >= nisabYearly;
  const zakatMaalYearly = isZakatMaalObligatory ? Math.round(params.netWealthAssets * 0.025) : 0;

  const PTKP_MAP: Record<typeof params.ptkpStatus, number> = {
    'TK/0': 54_000_000,
    'K/0': 58_500_000,
    'K/1': 63_000_000,
    'K/2': 67_500_000,
    'K/3': 72_000_000,
  };

  const annualGrossIncome = Math.max(0, Math.round(params.monthlyGrossIncome * 12));
  // Biaya jabatan 5% max 6jt/tahun
  const biayaJabatan = Math.min(6_000_000, Math.round(annualGrossIncome * 0.05));
  const netAnnualIncome = Math.max(0, annualGrossIncome - biayaJabatan);
  const ptkpAnnual = PTKP_MAP[params.ptkpStatus];
  const rawPkp = Math.max(0, netAnnualIncome - ptkpAnnual);
  // Pembulatan ribuan ke bawah sesuai aturan PPh 21
  const pkpAnnual = Math.floor(rawPkp / 1000) * 1000;

  // Tarif progresif UU HPP
  let remaining = pkpAnnual;
  let tax = 0;
  const brackets: Array<{ cap: number; rate: number }> = [
    { cap: 60_000_000, rate: 0.05 },
    { cap: 190_000_000, rate: 0.15 }, // 60jt - 250jt
    { cap: 250_000_000, rate: 0.25 }, // 250jt - 500jt
    { cap: 4_500_000_000, rate: 0.3 }, // 500jt - 5M
    { cap: Infinity, rate: 0.35 },
  ];

  for (const b of brackets) {
    if (remaining <= 0) break;
    const taxable = Math.min(remaining, b.cap);
    tax += taxable * b.rate;
    remaining -= taxable;
  }

  const estimatedAnnualPph21 = Math.round(tax);
  const estimatedMonthlyPph21 = Math.round(estimatedAnnualPph21 / 12);
  const effectiveTaxRatePct =
    annualGrossIncome > 0
      ? Math.round((estimatedAnnualPph21 / annualGrossIncome) * 1000) / 10
      : 0;

  return {
    nisabMonthly,
    nisabYearly,
    isZakatIncomeObligatory,
    zakatIncomeMonthly,
    isZakatMaalObligatory,
    zakatMaalYearly,
    annualGrossIncome,
    ptkpAnnual,
    pkpAnnual,
    estimatedAnnualPph21,
    estimatedMonthlyPph21,
    effectiveTaxRatePct,
  };
}

function nonNegativeOrZero(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export interface DebtPayoffMonth {
  month: number;
  payment: number;
  principal: number;
  interest: number;
  remainingBalance: number;
}

export interface DebtPayoffResult {
  monthsToPayoff: number;
  totalPayment: number;
  totalInterest: number;
  schedule: DebtPayoffMonth[];
}

export function calcDebtPayoff(params: {
  balance: number;
  annualInterestPct: number;
  monthlyPayment: number;
}): DebtPayoffResult {
  const initialBalance = nonNegativeOrZero(params.balance);
  const payment = nonNegativeOrZero(params.monthlyPayment);
  const monthlyRate = nonNegativeOrZero(params.annualInterestPct) / 100 / 12;
  const schedule: DebtPayoffMonth[] = [];
  let balance = initialBalance;
  let totalPayment = 0;
  let totalInterest = 0;

  if (balance > 0 && payment <= balance * monthlyRate) {
    return { monthsToPayoff: Infinity, totalPayment, totalInterest, schedule };
  }

  while (balance > 0 && schedule.length < 600) {
    const interest = balance * monthlyRate;
    const principal = Math.min(balance, payment - interest);
    const actualPayment = principal + interest;
    balance = principal === balance ? 0 : Math.max(0, balance - principal);
    totalPayment += actualPayment;
    totalInterest += interest;
    schedule.push({
      month: schedule.length + 1,
      payment: actualPayment,
      principal,
      interest,
      remainingBalance: balance,
    });
  }

  let monthsToPayoff = balance === 0 ? schedule.length : Infinity;
  if (balance > 0) {
    monthsToPayoff =
      monthlyRate === 0
        ? Math.ceil(initialBalance / payment)
        : Math.ceil(
            -Math.log1p(-(initialBalance * monthlyRate) / payment) / Math.log1p(monthlyRate),
          );
    totalPayment = monthlyRate === 0
      ? initialBalance
      : Math.round(payment * monthsToPayoff);
    totalInterest = Math.max(0, totalPayment - initialBalance);
  }

  return { monthsToPayoff, totalPayment, totalInterest, schedule };
}

export interface BreakEvenResult {
  contributionMarginPerUnit: number;
  breakEvenUnits: number;
  breakEvenRevenue: number;
  currentProfit: number;
  marginOfSafetyPct: number;
}

export function calcBreakEven(params: {
  fixedCosts: number;
  variableCostPerUnit: number;
  pricePerUnit: number;
  currentUnits?: number;
}): BreakEvenResult {
  const fixedCosts = nonNegativeOrZero(params.fixedCosts);
  const variableCostPerUnit = nonNegativeOrZero(params.variableCostPerUnit);
  const pricePerUnit = nonNegativeOrZero(params.pricePerUnit);
  const currentUnits = nonNegativeOrZero(params.currentUnits ?? 0);
  const contributionMarginPerUnit = pricePerUnit - variableCostPerUnit;
  const breakEvenUnits =
    contributionMarginPerUnit > 0 ? Math.ceil(fixedCosts / contributionMarginPerUnit) : Infinity;
  const breakEvenRevenue =
    contributionMarginPerUnit > 0 ? breakEvenUnits * pricePerUnit : Infinity;
  const currentProfit = currentUnits * contributionMarginPerUnit - fixedCosts;
  const marginOfSafetyPct =
    currentUnits === 0
      ? 0
      : ((currentUnits - breakEvenUnits) / currentUnits) * 100;

  return {
    contributionMarginPerUnit,
    breakEvenUnits,
    breakEvenRevenue,
    currentProfit,
    marginOfSafetyPct,
  };
}

export interface BusinessProfitResult {
  grossProfit: number;
  grossMarginPct: number;
  operatingProfit: number;
  netProfit: number;
  netMarginPct: number;
}

export function calcBusinessProfit(params: {
  revenue: number;
  cogs: number;
  operatingExpenses: number;
  taxRatePct: number;
}): BusinessProfitResult {
  const revenue = nonNegativeOrZero(params.revenue);
  const cogs = nonNegativeOrZero(params.cogs);
  const operatingExpenses = nonNegativeOrZero(params.operatingExpenses);
  const taxRatePct = Math.min(100, nonNegativeOrZero(params.taxRatePct));
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit - operatingExpenses;
  const tax = operatingProfit > 0 ? operatingProfit * (taxRatePct / 100) : 0;
  const netProfit = operatingProfit - tax;

  return {
    grossProfit,
    grossMarginPct: revenue > 0 ? (grossProfit / revenue) * 100 : 0,
    operatingProfit,
    netProfit,
    netMarginPct: revenue > 0 ? (netProfit / revenue) * 100 : 0,
  };
}

export interface InvestmentReturnResult {
  totalReturn: number;
  returnPct: number;
  annualizedReturnPct: number;
}

export function calcInvestmentReturn(params: {
  initialInvestment: number;
  finalValue: number;
  years: number;
}): InvestmentReturnResult {
  const initialInvestment = nonNegativeOrZero(params.initialInvestment);
  const finalValue = nonNegativeOrZero(params.finalValue);
  const years = nonNegativeOrZero(params.years);
  const totalReturn = finalValue - initialInvestment;

  if (initialInvestment === 0) {
    return { totalReturn, returnPct: 0, annualizedReturnPct: 0 };
  }

  const returnPct = (totalReturn / initialInvestment) * 100;
  if (years === 0) {
    return { totalReturn, returnPct, annualizedReturnPct: 0 };
  }

  return {
    totalReturn,
    returnPct,
    annualizedReturnPct: (Math.pow(finalValue / initialInvestment, 1 / years) - 1) * 100,
  };
}

export interface SavingsGoalResult {
  futureTarget: number;
  projectedSavings: number;
  gap: number;
  requiredMonthlySaving: number;
  monthsToGoal: number;
  progressPct: number;
}

export function calcSavingsGoal(params: {
  targetAmount: number;
  currentSavings: number;
  monthlyContribution: number;
  targetYears: number;
  annualReturnPct: number;
  annualInflationPct: number;
}): SavingsGoalResult {
  const years = Math.max(1, Math.min(50, Math.round(nonNegativeOrZero(params.targetYears))));
  const months = years * 12;
  const inflation = nonNegativeOrZero(params.annualInflationPct) / 100;
  const monthlyRate = nonNegativeOrZero(params.annualReturnPct) / 100 / 12;
  const current = nonNegativeOrZero(params.currentSavings);
  const contribution = nonNegativeOrZero(params.monthlyContribution);
  const futureTarget = Math.round(nonNegativeOrZero(params.targetAmount) * Math.pow(1 + inflation, years));
  const growthFactor = monthlyRate === 0 ? months : (Math.pow(1 + monthlyRate, months) - 1) / monthlyRate;
  const projectedSavings = Math.round(current * Math.pow(1 + monthlyRate, months) + contribution * growthFactor);
  const gap = Math.max(0, futureTarget - current * Math.pow(1 + monthlyRate, months));
  const requiredMonthlySaving = gap === 0 ? 0 : Math.ceil(gap / Math.max(1, growthFactor));
  let monthsToGoal = Infinity;
  if (futureTarget === 0 || current >= futureTarget) monthsToGoal = 0;
  else if (monthlyRate === 0 && contribution > 0) monthsToGoal = Math.ceil((futureTarget - current) / contribution);
  else if (monthlyRate > 0 && contribution > 0) {
    const accumulatedBase = current + contribution / monthlyRate;
    const ratio = (futureTarget + contribution / monthlyRate) / accumulatedBase;
    monthsToGoal = ratio <= 1 ? 1 : Math.ceil(Math.log(ratio) / Math.log1p(monthlyRate));
  }

  return {
    futureTarget,
    projectedSavings,
    gap: Math.max(0, futureTarget - projectedSavings),
    requiredMonthlySaving,
    monthsToGoal,
    progressPct: futureTarget > 0 ? Math.min(100, Math.round((projectedSavings / futureTarget) * 1000) / 10) : 100,
  };
}

export interface InflationResult {
  futureCost: number;
  purchasingPower: number;
  lostPurchasingPowerPct: number;
}

export function calcInflation(params: {
  amount: number;
  annualInflationPct: number;
  years: number;
}): InflationResult {
  const amount = nonNegativeOrZero(params.amount);
  const years = Math.max(0, Math.min(100, Math.round(nonNegativeOrZero(params.years))));
  const inflation = nonNegativeOrZero(params.annualInflationPct) / 100;
  const futureCost = Math.round(amount * Math.pow(1 + inflation, years));
  const purchasingPower = Math.round(amount / Math.pow(1 + inflation, years));
  return {
    futureCost,
    purchasingPower,
    lostPurchasingPowerPct: years === 0 ? 0 : Math.round((1 - 1 / Math.pow(1 + inflation, years)) * 1000) / 10,
  };
}

export interface FreelanceRateResult {
  hourlyRate: number;
  monthlyGrossTarget: number;
  annualBillableHours: number;
  effectiveHourlyRate: number;
}

export function calcFreelanceRate(params: {
  annualIncomeTarget: number;
  annualBusinessExpenses: number;
  billableHoursPerWeek: number;
  workingWeeksPerYear: number;
  taxReservePct: number;
}): FreelanceRateResult {
  const incomeTarget = nonNegativeOrZero(params.annualIncomeTarget);
  const expenses = nonNegativeOrZero(params.annualBusinessExpenses);
  const hoursPerWeek = Math.max(1, Math.min(80, nonNegativeOrZero(params.billableHoursPerWeek)));
  const weeks = Math.max(1, Math.min(52, nonNegativeOrZero(params.workingWeeksPerYear)));
  const taxReserve = Math.min(90, nonNegativeOrZero(params.taxReservePct)) / 100;
  const annualBillableHours = Math.round(hoursPerWeek * weeks);
  const hourlyRate = Math.ceil((incomeTarget + expenses) / (1 - taxReserve) / annualBillableHours);
  return {
    hourlyRate,
    monthlyGrossTarget: Math.round((incomeTarget + expenses) / (1 - taxReserve) / 12),
    annualBillableHours,
    effectiveHourlyRate: Math.round(hourlyRate * (1 - taxReserve) - expenses / annualBillableHours),
  };
}

export interface CashRunwayResult {
  netMonthlyBurn: number;
  runwayMonths: number;
  cashAtYearEnd: number;
  minimumCashRequired: number;
}

export function calcCashRunway(params: {
  availableCash: number;
  monthlyFixedCosts: number;
  monthlyVariableCosts: number;
  monthlyRevenue: number;
}): CashRunwayResult {
  const cash = nonNegativeOrZero(params.availableCash);
  const signedNetCashFlow =
    nonNegativeOrZero(params.monthlyRevenue) -
    nonNegativeOrZero(params.monthlyFixedCosts) -
    nonNegativeOrZero(params.monthlyVariableCosts);
  const netMonthlyBurn = Math.max(0, -signedNetCashFlow);
  return {
    netMonthlyBurn,
    runwayMonths: netMonthlyBurn === 0 ? Infinity : Math.floor(cash / netMonthlyBurn * 10) / 10,
    cashAtYearEnd: Math.round(cash + signedNetCashFlow * 12),
    minimumCashRequired: Math.round(netMonthlyBurn * 6),
  };
}

export interface BusinessRoiResult {
  netProfit: number;
  roiPct: number;
  annualizedRoiPct: number;
  paybackMonths: number;
}

export function calcBusinessRoi(params: {
  initialInvestment: number;
  finalValue: number;
  annualCashProfit: number;
  years: number;
}): BusinessRoiResult {
  const investment = nonNegativeOrZero(params.initialInvestment);
  const finalValue = nonNegativeOrZero(params.finalValue);
  const cashProfit = nonNegativeOrZero(params.annualCashProfit);
  const years = Math.max(1, Math.min(50, Math.round(nonNegativeOrZero(params.years))));
  const netProfit = finalValue + cashProfit * years - investment;
  const roiPct = investment > 0 ? (netProfit / investment) * 100 : 0;
  return {
    netProfit: Math.round(netProfit),
    roiPct: Math.round(roiPct * 10) / 10,
    annualizedRoiPct: investment > 0 && finalValue + cashProfit * years > 0
      ? Math.round((Math.pow((finalValue + cashProfit * years) / investment, 1 / years) - 1) * 1000) / 10
      : 0,
    paybackMonths: cashProfit > 0 ? Math.ceil(investment / cashProfit * 12) : Infinity,
  };
}

export interface PricingResult {
  sellingPrice: number;
  grossProfitPerUnit: number;
  markupPct: number;
  contributionPerUnit: number;
}

export function calcPricing(params: {
  unitCost: number;
  desiredMarginPct: number;
  taxPct: number;
  platformFeePct: number;
}): PricingResult {
  const cost = nonNegativeOrZero(params.unitCost);
  const margin = Math.min(95, nonNegativeOrZero(params.desiredMarginPct)) / 100;
  const deductions = Math.min(0.95, (nonNegativeOrZero(params.taxPct) + nonNegativeOrZero(params.platformFeePct)) / 100);
  const denominator = 1 - margin - deductions;
  const sellingPrice = denominator > 0 ? Math.ceil(cost / denominator) : Infinity;
  const contribution = Number.isFinite(sellingPrice) ? sellingPrice * (1 - deductions) - cost : 0;
  return {
    sellingPrice,
    grossProfitPerUnit: Math.round(contribution),
    markupPct: cost > 0 && Number.isFinite(contribution) ? Math.round((contribution / cost) * 1000) / 10 : 0,
    contributionPerUnit: Math.round(contribution),
  };
}

export interface CustomerEconomicsResult {
  cac: number;
  ltv: number;
  ltvCacRatio: number;
  paybackMonths: number;
}

export function calcCustomerEconomics(params: {
  marketingSpend: number;
  newCustomers: number;
  averageOrderValue: number;
  purchaseFrequencyPerYear: number;
  grossMarginPct: number;
  customerLifetimeMonths: number;
}): CustomerEconomicsResult {
  const customers = Math.max(1, Math.round(nonNegativeOrZero(params.newCustomers)));
  const cac = nonNegativeOrZero(params.marketingSpend) / customers;
  const monthlyGrossProfit = nonNegativeOrZero(params.averageOrderValue) *
    nonNegativeOrZero(params.purchaseFrequencyPerYear) / 12 *
    Math.min(100, nonNegativeOrZero(params.grossMarginPct)) / 100;
  const ltv = monthlyGrossProfit * Math.max(1, Math.round(nonNegativeOrZero(params.customerLifetimeMonths)));
  return {
    cac: Math.round(cac),
    ltv: Math.round(ltv),
    ltvCacRatio: cac > 0 ? Math.round((ltv / cac) * 10) / 10 : 0,
    paybackMonths: monthlyGrossProfit > 0 ? Math.ceil(cac / monthlyGrossProfit) : Infinity,
  };
}

export interface VehicleCostResult {
  loanPrincipal: number;
  monthlyLoanPayment: number;
  monthlyFuelCost: number;
  totalMonthlyCost: number;
  totalOwnershipCost: number;
}

export function calcVehicleCost(params: {
  purchasePrice: number;
  downPaymentPct: number;
  annualInterestPct: number;
  tenureYears: number;
  monthlyDistanceKm: number;
  fuelCostPerKm: number;
  annualMaintenance: number;
  annualInsurance: number;
  annualTax: number;
}): VehicleCostResult {
  const price = nonNegativeOrZero(params.purchasePrice);
  const downPayment = price * Math.min(100, nonNegativeOrZero(params.downPaymentPct)) / 100;
  const principal = Math.max(0, price - downPayment);
  const months = Math.max(1, Math.min(10, Math.round(nonNegativeOrZero(params.tenureYears)))) * 12;
  const monthlyRate = nonNegativeOrZero(params.annualInterestPct) / 100 / 12;
  const monthlyLoanPayment = principal === 0 ? 0 : monthlyRate === 0
    ? principal / months
    : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
  const monthlyFuelCost = nonNegativeOrZero(params.monthlyDistanceKm) * nonNegativeOrZero(params.fuelCostPerKm);
  const recurringAnnual = nonNegativeOrZero(params.annualMaintenance) + nonNegativeOrZero(params.annualInsurance) + nonNegativeOrZero(params.annualTax);
  const totalMonthlyCost = monthlyLoanPayment + monthlyFuelCost + recurringAnnual / 12;
  return {
    loanPrincipal: Math.round(principal),
    monthlyLoanPayment: Math.round(monthlyLoanPayment),
    monthlyFuelCost: Math.round(monthlyFuelCost),
    totalMonthlyCost: Math.round(totalMonthlyCost),
    totalOwnershipCost: Math.round(downPayment + totalMonthlyCost * months),
  };
}

export interface LifeInsuranceNeedsResult {
  incomeReplacementNeed: number;
  totalNeed: number;
  availableOffset: number;
  additionalCoverage: number;
  coveragePct: number;
}

export function calcLifeInsuranceNeeds(params: {
  annualIncome: number;
  incomeReplacementYears: number;
  outstandingDebt: number;
  educationFund: number;
  finalExpense: number;
  liquidAssets: number;
  existingCoverage: number;
}): LifeInsuranceNeedsResult {
  const annualIncome = nonNegativeOrZero(params.annualIncome);
  const years = Math.min(50, Math.round(nonNegativeOrZero(params.incomeReplacementYears)));
  const incomeNeed = annualIncome * years;
  const totalNeed = incomeNeed +
    nonNegativeOrZero(params.outstandingDebt) +
    nonNegativeOrZero(params.educationFund) +
    nonNegativeOrZero(params.finalExpense);
  const availableOffset = nonNegativeOrZero(params.liquidAssets) + nonNegativeOrZero(params.existingCoverage);
  return {
    incomeReplacementNeed: Math.round(incomeNeed),
    totalNeed: Math.round(totalNeed),
    availableOffset: Math.round(availableOffset),
    additionalCoverage: Math.round(Math.max(0, totalNeed - availableOffset)),
    coveragePct: totalNeed > 0 ? Math.min(100, Math.round(availableOffset / totalNeed * 1000) / 10) : 100,
  };
}

export interface RentVsBuyResult {
  monthlyMortgage: number;
  totalRent: number;
  netOwnershipCost: number;
  ownershipAdvantage: number;
  breakEvenYears: number;
  cheaperOption: 'rent' | 'buy' | 'equal';
}

export function calcRentVsBuy(params: {
  monthlyRent: number;
  purchasePrice: number;
  downPaymentPct: number;
  annualInterestPct: number;
  loanTenureYears: number;
  holdingYears: number;
  annualMaintenancePct: number;
  annualPropertyTaxPct: number;
  buyingCostPct: number;
  sellingCostPct: number;
  expectedPropertyGrowthPct: number;
  rentGrowthPct: number;
  alternativeReturnPct: number;
}): RentVsBuyResult {
  const price = nonNegativeOrZero(params.purchasePrice);
  const downPayment = price * Math.min(100, nonNegativeOrZero(params.downPaymentPct)) / 100;
  const principal = Math.max(0, price - downPayment);
  const loanMonths = Math.max(1, Math.min(40, Math.round(nonNegativeOrZero(params.loanTenureYears)))) * 12;
  const holdingYears = Math.max(1, Math.min(30, Math.round(nonNegativeOrZero(params.holdingYears))));
  const monthlyRate = nonNegativeOrZero(params.annualInterestPct) / 100 / 12;
  const monthlyMortgage = principal === 0 ? 0 : monthlyRate === 0
    ? principal / loanMonths
    : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -loanMonths));
  const buyingCosts = price * Math.min(100, nonNegativeOrZero(params.buyingCostPct)) / 100;
  const upfrontCost = downPayment + buyingCosts;
  const annualOwnershipCost = price * (
    Math.min(100, nonNegativeOrZero(params.annualMaintenancePct)) +
    Math.min(100, nonNegativeOrZero(params.annualPropertyTaxPct))
  ) / 100;
  const rentGrowth = nonNegativeOrZero(params.rentGrowthPct) / 100;
  const propertyGrowth = nonNegativeOrZero(params.expectedPropertyGrowthPct) / 100;
  const alternativeReturn = nonNegativeOrZero(params.alternativeReturnPct) / 100;
  const sellingCostRate = Math.min(100, nonNegativeOrZero(params.sellingCostPct)) / 100;

  let balance = principal;
  let mortgagePaid = 0;
  let totalRent = 0;
  let breakEvenYears = Infinity;

  for (let year = 1; year <= holdingYears; year += 1) {
    totalRent += nonNegativeOrZero(params.monthlyRent) * 12 * Math.pow(1 + rentGrowth, year - 1);
    for (let month = 0; month < 12 && balance > 0; month += 1) {
      const interest = balance * monthlyRate;
      const principalPaid = Math.min(balance, monthlyMortgage - interest);
      mortgagePaid += principalPaid + interest;
      balance = Math.max(0, balance - principalPaid);
    }
    const saleValue = price * Math.pow(1 + propertyGrowth, year);
    const netSaleProceeds = saleValue * (1 - sellingCostRate) - balance;
    const opportunityCost = upfrontCost * (Math.pow(1 + alternativeReturn, year) - 1);
    const ownershipCost = upfrontCost + mortgagePaid + annualOwnershipCost * year + opportunityCost - netSaleProceeds;
    if (breakEvenYears === Infinity && ownershipCost <= totalRent) breakEvenYears = year;
  }

  const saleValue = price * Math.pow(1 + propertyGrowth, holdingYears);
  const netOwnershipCost = upfrontCost + mortgagePaid + annualOwnershipCost * holdingYears +
    upfrontCost * (Math.pow(1 + alternativeReturn, holdingYears) - 1) -
    (saleValue * (1 - sellingCostRate) - balance);
  const ownershipAdvantage = totalRent - netOwnershipCost;

  return {
    monthlyMortgage: Math.round(monthlyMortgage),
    totalRent: Math.round(totalRent),
    netOwnershipCost: Math.round(netOwnershipCost),
    ownershipAdvantage: Math.round(ownershipAdvantage),
    breakEvenYears,
    cheaperOption: Math.abs(ownershipAdvantage) < 1 ? 'equal' : ownershipAdvantage > 0 ? 'buy' : 'rent',
  };
}

export interface NpvIrrResult {
  npv: number;
  irrPct: number | null;
  profitabilityIndex: number;
  discountedPaybackMonths: number;
}

export function calcNpvIrr(params: {
  initialInvestment: number;
  annualCashFlow: number;
  years: number;
  discountRatePct: number;
  terminalValue: number;
}): NpvIrrResult {
  const investment = nonNegativeOrZero(params.initialInvestment);
  const cashFlow = nonNegativeOrZero(params.annualCashFlow);
  const years = Math.max(1, Math.min(50, Math.round(nonNegativeOrZero(params.years))));
  const terminalValue = nonNegativeOrZero(params.terminalValue);
  const discountRate = Math.min(100, nonNegativeOrZero(params.discountRatePct)) / 100;
  const npvAt = (rate: number) => {
    let value = -investment;
    for (let year = 1; year <= years; year += 1) {
      value += (cashFlow + (year === years ? terminalValue : 0)) / Math.pow(1 + rate, year);
    }
    return value;
  };
  const presentValue = npvAt(discountRate) + investment;
  let irrPct: number | null = null;
  if (investment > 0 && (cashFlow > 0 || terminalValue > 0)) {
    let lower = -0.999999;
    let upper = 1;
    let lowerValue = npvAt(lower);
    let upperValue = npvAt(upper);
    while (lowerValue * upperValue > 0 && upper < 1_000_000) {
      upper *= 2;
      upperValue = npvAt(upper);
    }
    if (lowerValue * upperValue <= 0) {
      for (let iteration = 0; iteration < 100; iteration += 1) {
        const midpoint = (lower + upper) / 2;
        const midpointValue = npvAt(midpoint);
        if (lowerValue * midpointValue <= 0) {
          upper = midpoint;
          upperValue = midpointValue;
        } else {
          lower = midpoint;
          lowerValue = midpointValue;
        }
      }
      irrPct = Math.round((lower + upper) / 2 * 10000) / 100;
    }
  }

  let discountedPaybackMonths = Infinity;
  if (investment === 0) discountedPaybackMonths = 0;
  else {
    let recovered = 0;
    for (let year = 1; year <= years; year += 1) {
      const yearlyPresentValue = (cashFlow + (year === years ? terminalValue : 0)) / Math.pow(1 + discountRate, year);
      if (recovered + yearlyPresentValue >= investment) {
        const fraction = yearlyPresentValue > 0 ? (investment - recovered) / yearlyPresentValue : 1;
        discountedPaybackMonths = Math.round(((year - 1) + fraction) * 12);
        break;
      }
      recovered += yearlyPresentValue;
    }
  }

  return {
    npv: Math.round(presentValue - investment),
    irrPct,
    profitabilityIndex: investment > 0 ? Math.round(presentValue / investment * 100) / 100 : 0,
    discountedPaybackMonths,
  };
}

export interface InventoryTurnoverResult {
  averageInventory: number;
  turnoverPerYear: number;
  daysInventoryOutstanding: number;
  targetAverageInventory: number;
  excessInventory: number;
}

export function calcInventoryTurnover(params: {
  annualCogs: number;
  beginningInventory: number;
  endingInventory: number;
  targetTurnoverPerYear: number;
}): InventoryTurnoverResult {
  const cogs = nonNegativeOrZero(params.annualCogs);
  const averageInventory = (nonNegativeOrZero(params.beginningInventory) + nonNegativeOrZero(params.endingInventory)) / 2;
  const targetTurnover = nonNegativeOrZero(params.targetTurnoverPerYear);
  const turnoverPerYear = averageInventory > 0 ? cogs / averageInventory : cogs > 0 ? Infinity : 0;
  const targetAverageInventory = targetTurnover > 0 ? cogs / targetTurnover : 0;
  return {
    averageInventory: Math.round(averageInventory),
    turnoverPerYear: Math.round(turnoverPerYear * 10) / 10,
    daysInventoryOutstanding: turnoverPerYear > 0 ? Math.round(365 / turnoverPerYear) : cogs > 0 ? Infinity : 0,
    targetAverageInventory: Math.round(targetAverageInventory),
    excessInventory: Math.round(Math.max(0, averageInventory - targetAverageInventory)),
  };
}

export interface CashConversionCycleResult {
  daysSalesOutstanding: number;
  daysInventoryOutstanding: number;
  daysPayableOutstanding: number;
  cashConversionCycleDays: number;
  workingCapital: number;
}

export function calcCashConversionCycle(params: {
  annualRevenue: number;
  annualCogs: number;
  averageReceivables: number;
  averageInventory: number;
  averagePayables: number;
}): CashConversionCycleResult {
  const revenue = nonNegativeOrZero(params.annualRevenue);
  const cogs = nonNegativeOrZero(params.annualCogs);
  const receivables = nonNegativeOrZero(params.averageReceivables);
  const inventory = nonNegativeOrZero(params.averageInventory);
  const payables = nonNegativeOrZero(params.averagePayables);
  const daysSalesOutstanding = revenue > 0 ? receivables / revenue * 365 : 0;
  const daysInventoryOutstanding = cogs > 0 ? inventory / cogs * 365 : 0;
  const daysPayableOutstanding = cogs > 0 ? payables / cogs * 365 : 0;
  return {
    daysSalesOutstanding: Math.round(daysSalesOutstanding),
    daysInventoryOutstanding: Math.round(daysInventoryOutstanding),
    daysPayableOutstanding: Math.round(daysPayableOutstanding),
    cashConversionCycleDays: Math.round(daysSalesOutstanding + daysInventoryOutstanding - daysPayableOutstanding),
    workingCapital: Math.round(receivables + inventory - payables),
  };
}

export interface EconomicOrderQuantityResult {
  economicOrderQuantity: number;
  ordersPerYear: number;
  annualOrderingCost: number;
  annualHoldingCost: number;
  totalAnnualInventoryCost: number;
  reorderPoint: number;
}

export function calcEconomicOrderQuantity(params: {
  annualDemand: number;
  orderingCostPerOrder: number;
  holdingCostPerUnitPerYear: number;
  leadTimeDays: number;
  safetyStock: number;
}): EconomicOrderQuantityResult {
  const demand = nonNegativeOrZero(params.annualDemand);
  const orderingCost = nonNegativeOrZero(params.orderingCostPerOrder);
  const holdingCost = nonNegativeOrZero(params.holdingCostPerUnitPerYear);
  const economicOrderQuantity = demand > 0 && orderingCost > 0 && holdingCost > 0
    ? Math.ceil(Math.sqrt(2 * demand * orderingCost / holdingCost))
    : 0;
  const ordersPerYear = economicOrderQuantity > 0 ? demand / economicOrderQuantity : 0;
  const leadTimeDays = Math.max(0, nonNegativeOrZero(params.leadTimeDays));
  return {
    economicOrderQuantity,
    ordersPerYear: Math.round(ordersPerYear * 10) / 10,
    annualOrderingCost: Math.round(ordersPerYear * orderingCost),
    annualHoldingCost: Math.round(economicOrderQuantity / 2 * holdingCost),
    totalAnnualInventoryCost: Math.round(ordersPerYear * orderingCost + economicOrderQuantity / 2 * holdingCost),
    reorderPoint: Math.ceil(demand / 365 * leadTimeDays + nonNegativeOrZero(params.safetyStock)),
  };
}
