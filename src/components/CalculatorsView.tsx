import React from 'react';
import {
  BadgeDollarSign,
  BriefcaseBusiness,
  Calculator,
  CarFront,
  ChartNoAxesCombined,
  Coins,
  Boxes,
  GraduationCap,
  Home,
  Landmark,
  Package,
  ReceiptText,
  Scale,
  Search,
  ShieldCheck,
  ShieldPlus,
  Tags,
  Target,
  Timer,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import type { FinanceState } from '../types/finance';
import {
  calcBreakEven,
  calcBusinessProfit,
  calcCashConversionCycle,
  calcCashRunway,
  calcCompoundInterest,
  calcCustomerEconomics,
  calcDebtPayoff,
  calcEconomicOrderQuantity,
  calcEducationFund,
  calcEmergencyFund,
  calcBusinessRoi,
  calcFreelanceRate,
  calcInflation,
  calcInventoryTurnover,
  calcInvestmentReturn,
  calcLifeInsuranceNeeds,
  calcLoanAmortization,
  calcNpvIrr,
  calcPricing,
  calcRentVsBuy,
  calcRetirementPlan,
  calcSavingsGoal,
  calcVehicleCost,
  calcZakatAndTax,
  type HouseholdStatus,
} from '../utils/calculators';
import {
  computeAccountSummary,
  computeMonthlyCashflow,
  DEFAULT_EXCHANGE_RATES,
  formatCurrency,
  getEffectiveDaysElapsed,
  normalizePayCycle,
} from '../utils/finance';

type CalcTab =
  | 'emergency' | 'compound' | 'loan' | 'debt_payoff' | 'retirement' | 'education'
  | 'zakat_tax' | 'investment_return' | 'savings_goal' | 'inflation' | 'vehicle'
  | 'insurance' | 'rent_buy'
  | 'break_even' | 'business_profit' | 'freelance' | 'runway' | 'roi' | 'pricing'
  | 'customer' | 'npv_irr' | 'inventory' | 'cash_cycle' | 'eoq';

interface CalculatorsViewProps {
  state: FinanceState;
  activeMonth: string;
  todayStr: string;
}

const PERSONAL_TABS: Array<{
  id: CalcTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'emergency', label: 'Dana Darurat', description: 'Target dana cadangan berdasarkan biaya hidup', icon: ShieldCheck },
  { id: 'compound', label: 'Investasi & Bunga', description: 'Pertumbuhan investasi dan nilai riil', icon: TrendingUp },
  { id: 'loan', label: 'KPR & Cicilan', description: 'Angsunan, total bunga, dan rasio DSR', icon: Home },
  { id: 'debt_payoff', label: 'Lunasi Utang', description: 'Jadwal pelunasan dan total pembayaran', icon: WalletCards },
  { id: 'investment_return', label: 'Return Investasi', description: 'Return total dan CAGR', icon: ChartNoAxesCombined },
  { id: 'retirement', label: 'Dana Pensiun', description: 'Kebutuhan korpus dan investasi bulanan', icon: Landmark },
  { id: 'education', label: 'Dana Pendidikan', description: 'Biaya masa depan dan tabungan bulanan', icon: GraduationCap },
  { id: 'zakat_tax', label: 'Zakat & PPh 21', description: 'Nisab, zakat, dan estimasi pajak', icon: Calculator },
  { id: 'savings_goal', label: 'Target Tabungan', description: 'Rencana menabung untuk target berinflasi', icon: Target },
  { id: 'inflation', label: 'Daya Beli & Inflasi', description: 'Nilai uang di masa depan', icon: Coins },
  { id: 'vehicle', label: 'Biaya Kendaraan', description: 'Angsunan, BBM, perawatan, dan total kepemilikan', icon: CarFront },
  { id: 'insurance', label: 'Asuransi Jiwa', description: 'Kebutuhan perlindungan keluarga dengan metode DIME', icon: ShieldPlus },
  { id: 'rent_buy', label: 'Sewa vs Beli Rumah', description: 'Bandingkan biaya sewa dan kepemilikan jangka panjang', icon: Home },
];

const BUSINESS_TABS: Array<{
  id: CalcTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'break_even', label: 'Break-Even', description: 'Volume dan omzet titik impas', icon: Scale },
  { id: 'business_profit', label: 'Laba Bisnis', description: 'Margin kotor, operasional, dan bersih', icon: BadgeDollarSign },
  { id: 'freelance', label: 'Tarif Freelance', description: 'Tarif per jam dari target penghasilan', icon: BriefcaseBusiness },
  { id: 'runway', label: 'Runway Kas', description: 'Lama usaha bertahan sebelum kas habis', icon: Timer },
  { id: 'roi', label: 'ROI Bisnis', description: 'Keuntungan investasi dan waktu balik modal', icon: ChartNoAxesCombined },
  { id: 'pricing', label: 'Harga Jual', description: 'Harga berdasarkan margin, pajak, dan komisi', icon: Tags },
  { id: 'customer', label: 'CAC & LTV', description: 'Biaya akuisisi dan nilai pelanggan', icon: Users },
  { id: 'npv_irr', label: 'NPV & IRR', description: 'Nilai sekarang arus kas dan tingkat imbal hasil internal', icon: ChartNoAxesCombined },
  { id: 'inventory', label: 'Perputaran Persediaan', description: 'Efisiensi stok, hari persediaan, dan kelebihan stok', icon: Package },
  { id: 'cash_cycle', label: 'Siklus Kas Kerja', description: 'Hari piutang, persediaan, utang, dan kas tertahan', icon: ReceiptText },
  { id: 'eoq', label: 'Pemesanan Ekonomis', description: 'Jumlah pesanan optimal dan titik pemesanan ulang', icon: Boxes },
];

const ALL_CALCULATORS = [
  ...PERSONAL_TABS.map((item) => ({ ...item, group: 'personal' as const })),
  ...BUSINESS_TABS.map((item) => ({ ...item, group: 'business' as const })),
];

function NumberField({ id, label, value, onChange, min = 0, step, max }: {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-700 dark:text-zinc-300">{label}</label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
      />
    </div>
  );
}

function ResultStat({ label, value, positive }: { label: string; value: string; positive?: boolean }) {
  return (
    <div className="rounded-2xl bg-black/[0.03] p-4 dark:bg-white/[0.045]">
      <span className="text-xs text-slate-500 dark:text-zinc-400">{label}</span>
      <p className={`mt-1.5 break-words font-mono-num text-lg font-bold ${positive === true ? 'text-emerald-600 dark:text-[#30D158]' : positive === false ? 'text-[#FF3B30] dark:text-[#FF453A]' : 'text-slate-900 dark:text-white'}`}>{value}</p>
    </div>
  );
}

// Inactive calculator panels never read their cached result.
function useActiveResult<T>(active: boolean, calculate: () => T, dependencies: React.DependencyList): T {
  return React.useMemo(() => active ? calculate() : null, [active, ...dependencies]) as T;
}

export function CalculatorsView({ state, activeMonth, todayStr }: CalculatorsViewProps) {
  const { currency, privacyMode } = state.settings;
  const rates = state.settings.exchangeRates ?? DEFAULT_EXCHANGE_RATES;
  const summary = React.useMemo(
    () => computeAccountSummary(state.accounts, state.debts, rates),
    [state.accounts, state.debts, rates],
  );
  const payCycle = React.useMemo(
    () => normalizePayCycle(state.settings.payCycle ?? state.settings.cycleStartDay),
    [state.settings.payCycle, state.settings.cycleStartDay],
  );
  const daysElapsed = getEffectiveDaysElapsed(activeMonth, todayStr, payCycle);
  const cf = React.useMemo(
    () => computeMonthlyCashflow(state.transactions, activeMonth, daysElapsed, payCycle),
    [state.transactions, activeMonth, daysElapsed, payCycle],
  );

  const [tab, setTab] = React.useState<CalcTab>('emergency');
  const [calcSearch, setCalcSearch] = React.useState('');
  const [calcFilter, setCalcFilter] = React.useState<'all' | 'personal' | 'business'>('all');

  // 1. Emergency Fund state
  const [efExpense, setEfExpense] = React.useState(Math.max(5_000_000, cf.expense || 8_500_000));
  const [efStatus, setEfStatus] = React.useState<HouseholdStatus>('single');
  const [efDependents, setEfDependents] = React.useState(1);
  const [efCurrent, setEfCurrent] = React.useState(summary.liquidCash);
  const [efMonthlySave, setEfMonthlySave] = React.useState(Math.max(2_000_000, Math.max(0, cf.netCashflow)));

  // 2. Compound Interest state
  const [ciInitial, setCiInitial] = React.useState(summary.investments || 25_000_000);
  const [ciMonthly, setCiMonthly] = React.useState(3_000_000);
  const [ciReturn, setCiReturn] = React.useState(10);
  const [ciInflation, setCiInflation] = React.useState(4);
  const [ciYears, setCiYears] = React.useState(15);

  // 3. KPR / Loan state
  const [loanPrice, setLoanPrice] = React.useState(950_000_000);
  const [loanDpPct, setLoanDpPct] = React.useState(20);
  const [loanRatePct, setLoanRatePct] = React.useState(7.5);
  const [loanYears, setLoanYears] = React.useState(15);
  const [loanIncome, setLoanIncome] = React.useState(Math.max(15_000_000, cf.income || 21_000_000));

  // 4. Retirement state
  const [retAgeNow, setRetAgeNow] = React.useState(28);
  const [retAgeTarget, setRetAgeTarget] = React.useState(55);
  const [retExpense, setRetExpense] = React.useState(Math.max(6_000_000, cf.expense || 9_000_000));
  const [retSavings, setRetSavings] = React.useState(summary.investments);
  const [retReturn, setRetReturn] = React.useState(10);
  const [retInflation, setRetInflation] = React.useState(4);
  const [retSwr, setRetSwr] = React.useState(4);

  // 5. Education state
  const [eduCost, setEduCost] = React.useState(180_000_000);
  const [eduYears, setEduYears] = React.useState(10);
  const [eduInfl, setEduInfl] = React.useState(8);
  const [eduReturn, setEduReturn] = React.useState(9);
  const [eduExisting, setEduExisting] = React.useState(15_000_000);

  // 6. Zakat & PPh 21 state
  const [ztIncome, setZtIncome] = React.useState(Math.max(10_000_000, cf.income || 20_000_000));
  const [ztGoldPrice, setZtGoldPrice] = React.useState(1_450_000);
  const [ztWealth, setZtWealth] = React.useState(summary.netWorth);
  const [ztPtkp, setZtPtkp] = React.useState<'TK/0' | 'K/0' | 'K/1' | 'K/2' | 'K/3'>('TK/0');

  const [debtBalance, setDebtBalance] = React.useState(Math.max(1_000_000, summary.liabilities));
  const [debtRate, setDebtRate] = React.useState(12);
  const [debtPayment, setDebtPayment] = React.useState(2_000_000);

  const [beFixed, setBeFixed] = React.useState(15_000_000);
  const [beVariable, setBeVariable] = React.useState(25_000);
  const [bePrice, setBePrice] = React.useState(50_000);
  const [beUnits, setBeUnits] = React.useState(600);

  const [bpRevenue, setBpRevenue] = React.useState(Math.max(1_000_000, cf.income || 50_000_000));
  const [bpCogs, setBpCogs] = React.useState(30_000_000);
  const [bpOpex, setBpOpex] = React.useState(12_000_000);
  const [bpTax, setBpTax] = React.useState(11);

  const [irInitial, setIrInitial] = React.useState(Math.max(1, summary.investments || 25_000_000));
  const [irFinal, setIrFinal] = React.useState(40_000_000);
  const [irYears, setIrYears] = React.useState(5);

  const [sgTarget, setSgTarget] = React.useState(100_000_000);
  const [sgCurrent, setSgCurrent] = React.useState(20_000_000);
  const [sgMonthly, setSgMonthly] = React.useState(2_000_000);
  const [sgYears, setSgYears] = React.useState(5);
  const [sgReturn, setSgReturn] = React.useState(7);
  const [sgInflation, setSgInflation] = React.useState(4);

  const [infAmount, setInfAmount] = React.useState(10_000_000);
  const [infRate, setInfRate] = React.useState(4);
  const [infYears, setInfYears] = React.useState(10);

  const [vcPrice, setVcPrice] = React.useState(250_000_000);
  const [vcDp, setVcDp] = React.useState(20);
  const [vcRate, setVcRate] = React.useState(9);
  const [vcYears, setVcYears] = React.useState(5);
  const [vcDistance, setVcDistance] = React.useState(800);
  const [vcFuel, setVcFuel] = React.useState(10_500);
  const [vcMaintenance, setVcMaintenance] = React.useState(3_000_000);
  const [vcInsurance, setVcInsurance] = React.useState(4_500_000);
  const [vcTax, setVcTax] = React.useState(1_000_000);

  const [flIncome, setFlIncome] = React.useState(180_000_000);
  const [flExpenses, setFlExpenses] = React.useState(24_000_000);
  const [flHours, setFlHours] = React.useState(20);
  const [flWeeks, setFlWeeks] = React.useState(46);
  const [flTax, setFlTax] = React.useState(15);

  const [runCash, setRunCash] = React.useState(summary.liquidCash || 150_000_000);
  const [runFixed, setRunFixed] = React.useState(35_000_000);
  const [runVariable, setRunVariable] = React.useState(15_000_000);
  const [runRevenue, setRunRevenue] = React.useState(40_000_000);

  const [roiInitial, setRoiInitial] = React.useState(100_000_000);
  const [roiFinal, setRoiFinal] = React.useState(140_000_000);
  const [roiProfit, setRoiProfit] = React.useState(20_000_000);
  const [roiYears, setRoiYears] = React.useState(3);

  const [priceCost, setPriceCost] = React.useState(35_000);
  const [priceMargin, setPriceMargin] = React.useState(30);
  const [priceTax, setPriceTax] = React.useState(11);
  const [priceFee, setPriceFee] = React.useState(5);

  const [ceMarketing, setCeMarketing] = React.useState(20_000_000);
  const [ceCustomers, setCeCustomers] = React.useState(200);
  const [ceAov, setCeAov] = React.useState(150_000);
  const [ceFrequency, setCeFrequency] = React.useState(4);
  const [ceMargin, setCeMargin] = React.useState(40);
  const [ceLifetime, setCeLifetime] = React.useState(24);

  const [insIncome, setInsIncome] = React.useState(Math.max(120_000_000, cf.income * 12 || 180_000_000));
  const [insYears, setInsYears] = React.useState(10);
  const [insDebt, setInsDebt] = React.useState(summary.liabilities || 200_000_000);
  const [insEducation, setInsEducation] = React.useState(150_000_000);
  const [insFinal, setInsFinal] = React.useState(50_000_000);
  const [insAssets, setInsAssets] = React.useState(summary.liquidCash);
  const [insCoverage, setInsCoverage] = React.useState(100_000_000);

  const [rbRent, setRbRent] = React.useState(3_000_000);
  const [rbPrice, setRbPrice] = React.useState(800_000_000);
  const [rbDownPayment, setRbDownPayment] = React.useState(20);
  const [rbRate, setRbRate] = React.useState(7.5);
  const [rbLoanYears, setRbLoanYears] = React.useState(20);
  const [rbHoldingYears, setRbHoldingYears] = React.useState(7);
  const [rbMaintenance, setRbMaintenance] = React.useState(1);
  const [rbPropertyTax, setRbPropertyTax] = React.useState(0.2);
  const [rbBuyingCost, setRbBuyingCost] = React.useState(3);
  const [rbSellingCost, setRbSellingCost] = React.useState(5);
  const [rbPropertyGrowth, setRbPropertyGrowth] = React.useState(5);
  const [rbRentGrowth, setRbRentGrowth] = React.useState(3);
  const [rbAlternativeReturn, setRbAlternativeReturn] = React.useState(6);

  const [npvInitial, setNpvInitial] = React.useState(500_000_000);
  const [npvCashFlow, setNpvCashFlow] = React.useState(150_000_000);
  const [npvYears, setNpvYears] = React.useState(5);
  const [npvDiscount, setNpvDiscount] = React.useState(12);
  const [npvTerminal, setNpvTerminal] = React.useState(100_000_000);

  const [invCogs, setInvCogs] = React.useState(1_200_000_000);
  const [invBeginning, setInvBeginning] = React.useState(200_000_000);
  const [invEnding, setInvEnding] = React.useState(300_000_000);
  const [invTargetTurns, setInvTargetTurns] = React.useState(6);

  const [cccRevenue, setCccRevenue] = React.useState(1_200_000_000);
  const [cccCogs, setCccCogs] = React.useState(800_000_000);
  const [cccReceivables, setCccReceivables] = React.useState(200_000_000);
  const [cccInventory, setCccInventory] = React.useState(160_000_000);
  const [cccPayables, setCccPayables] = React.useState(120_000_000);

  const [eoqDemand, setEoqDemand] = React.useState(12_000);
  const [eoqOrderingCost, setEoqOrderingCost] = React.useState(75_000);
  const [eoqHoldingCost, setEoqHoldingCost] = React.useState(12_500);
  const [eoqLeadTime, setEoqLeadTime] = React.useState(14);
  const [eoqSafetyStock, setEoqSafetyStock] = React.useState(100);

  const efRes = useActiveResult(tab === 'emergency', () => calcEmergencyFund({
    monthlyEssentialExpense: efExpense,
    status: efStatus,
    dependentsCount: efDependents,
    currentEmergencyFund: efCurrent,
    monthlySavingContribution: efMonthlySave,
  }), [efExpense, efStatus, efDependents, efCurrent, efMonthlySave]);

  const ciRes = useActiveResult(tab === 'compound', () => calcCompoundInterest({
    initialPrincipal: ciInitial,
    monthlyContribution: ciMonthly,
    annualReturnPct: ciReturn,
    annualInflationPct: ciInflation,
    years: ciYears,
  }), [ciInitial, ciMonthly, ciReturn, ciInflation, ciYears]);

  const loanRes = useActiveResult(tab === 'loan', () => calcLoanAmortization({
    assetPrice: loanPrice,
    downPaymentPct: loanDpPct,
    annualInterestPct: loanRatePct,
    tenureYears: loanYears,
    monthlyIncome: loanIncome,
  }), [loanPrice, loanDpPct, loanRatePct, loanYears, loanIncome]);

  const retRes = useActiveResult(tab === 'retirement', () => calcRetirementPlan({
    currentAge: retAgeNow,
    retirementAge: retAgeTarget,
    currentMonthlyExpense: retExpense,
    currentSavings: retSavings,
    annualReturnPct: retReturn,
    annualInflationPct: retInflation,
    safeWithdrawalRatePct: retSwr,
  }), [retAgeNow, retAgeTarget, retExpense, retSavings, retReturn, retInflation, retSwr]);

  const eduRes = useActiveResult(tab === 'education', () => calcEducationFund({
    currentCost: eduCost,
    yearsUntilEntry: eduYears,
    educationInflationPct: eduInfl,
    expectedReturnPct: eduReturn,
    existingFund: eduExisting,
  }), [eduCost, eduYears, eduInfl, eduReturn, eduExisting]);

  const ztRes = useActiveResult(tab === 'zakat_tax', () => calcZakatAndTax({
    monthlyGrossIncome: ztIncome,
    goldPricePerGram: ztGoldPrice,
    netWealthAssets: ztWealth,
    ptkpStatus: ztPtkp,
  }), [ztIncome, ztGoldPrice, ztWealth, ztPtkp]);

  const debtRes = useActiveResult(tab === 'debt_payoff',
    () => calcDebtPayoff({ balance: debtBalance, annualInterestPct: debtRate, monthlyPayment: debtPayment }),
    [debtBalance, debtRate, debtPayment],
  );
  const beRes = useActiveResult(tab === 'break_even',
    () => calcBreakEven({ fixedCosts: beFixed, variableCostPerUnit: beVariable, pricePerUnit: bePrice, currentUnits: beUnits }),
    [beFixed, beVariable, bePrice, beUnits],
  );
  const bpRes = useActiveResult(tab === 'business_profit',
    () => calcBusinessProfit({ revenue: bpRevenue, cogs: bpCogs, operatingExpenses: bpOpex, taxRatePct: bpTax }),
    [bpRevenue, bpCogs, bpOpex, bpTax],
  );
  const irRes = useActiveResult(tab === 'investment_return',
    () => calcInvestmentReturn({ initialInvestment: irInitial, finalValue: irFinal, years: irYears }),
    [irInitial, irFinal, irYears],
  );
  const sgRes = useActiveResult(tab === 'savings_goal',
    () => calcSavingsGoal({ targetAmount: sgTarget, currentSavings: sgCurrent, monthlyContribution: sgMonthly, targetYears: sgYears, annualReturnPct: sgReturn, annualInflationPct: sgInflation }),
    [sgTarget, sgCurrent, sgMonthly, sgYears, sgReturn, sgInflation],
  );
  const infRes = useActiveResult(tab === 'inflation',
    () => calcInflation({ amount: infAmount, annualInflationPct: infRate, years: infYears }),
    [infAmount, infRate, infYears],
  );
  const vcRes = useActiveResult(tab === 'vehicle',
    () => calcVehicleCost({ purchasePrice: vcPrice, downPaymentPct: vcDp, annualInterestPct: vcRate, tenureYears: vcYears, monthlyDistanceKm: vcDistance, fuelCostPerKm: vcFuel, annualMaintenance: vcMaintenance, annualInsurance: vcInsurance, annualTax: vcTax }),
    [vcPrice, vcDp, vcRate, vcYears, vcDistance, vcFuel, vcMaintenance, vcInsurance, vcTax],
  );
  const flRes = useActiveResult(tab === 'freelance',
    () => calcFreelanceRate({ annualIncomeTarget: flIncome, annualBusinessExpenses: flExpenses, billableHoursPerWeek: flHours, workingWeeksPerYear: flWeeks, taxReservePct: flTax }),
    [flIncome, flExpenses, flHours, flWeeks, flTax],
  );
  const runRes = useActiveResult(tab === 'runway',
    () => calcCashRunway({ availableCash: runCash, monthlyFixedCosts: runFixed, monthlyVariableCosts: runVariable, monthlyRevenue: runRevenue }),
    [runCash, runFixed, runVariable, runRevenue],
  );
  const roiRes = useActiveResult(tab === 'roi',
    () => calcBusinessRoi({ initialInvestment: roiInitial, finalValue: roiFinal, annualCashProfit: roiProfit, years: roiYears }),
    [roiInitial, roiFinal, roiProfit, roiYears],
  );
  const priceRes = useActiveResult(tab === 'pricing',
    () => calcPricing({ unitCost: priceCost, desiredMarginPct: priceMargin, taxPct: priceTax, platformFeePct: priceFee }),
    [priceCost, priceMargin, priceTax, priceFee],
  );
  const ceRes = useActiveResult(tab === 'customer',
    () => calcCustomerEconomics({ marketingSpend: ceMarketing, newCustomers: ceCustomers, averageOrderValue: ceAov, purchaseFrequencyPerYear: ceFrequency, grossMarginPct: ceMargin, customerLifetimeMonths: ceLifetime }),
    [ceMarketing, ceCustomers, ceAov, ceFrequency, ceMargin, ceLifetime],
  );
  const insRes = useActiveResult(tab === 'insurance',
    () => calcLifeInsuranceNeeds({ annualIncome: insIncome, incomeReplacementYears: insYears, outstandingDebt: insDebt, educationFund: insEducation, finalExpense: insFinal, liquidAssets: insAssets, existingCoverage: insCoverage }),
    [insIncome, insYears, insDebt, insEducation, insFinal, insAssets, insCoverage],
  );
  const rbRes = useActiveResult(tab === 'rent_buy',
    () => calcRentVsBuy({ monthlyRent: rbRent, purchasePrice: rbPrice, downPaymentPct: rbDownPayment, annualInterestPct: rbRate, loanTenureYears: rbLoanYears, holdingYears: rbHoldingYears, annualMaintenancePct: rbMaintenance, annualPropertyTaxPct: rbPropertyTax, buyingCostPct: rbBuyingCost, sellingCostPct: rbSellingCost, expectedPropertyGrowthPct: rbPropertyGrowth, rentGrowthPct: rbRentGrowth, alternativeReturnPct: rbAlternativeReturn }),
    [rbRent, rbPrice, rbDownPayment, rbRate, rbLoanYears, rbHoldingYears, rbMaintenance, rbPropertyTax, rbBuyingCost, rbSellingCost, rbPropertyGrowth, rbRentGrowth, rbAlternativeReturn],
  );
  const npvRes = useActiveResult(tab === 'npv_irr',
    () => calcNpvIrr({ initialInvestment: npvInitial, annualCashFlow: npvCashFlow, years: npvYears, discountRatePct: npvDiscount, terminalValue: npvTerminal }),
    [npvInitial, npvCashFlow, npvYears, npvDiscount, npvTerminal],
  );
  const invRes = useActiveResult(tab === 'inventory',
    () => calcInventoryTurnover({ annualCogs: invCogs, beginningInventory: invBeginning, endingInventory: invEnding, targetTurnoverPerYear: invTargetTurns }),
    [invCogs, invBeginning, invEnding, invTargetTurns],
  );
  const cccRes = useActiveResult(tab === 'cash_cycle',
    () => calcCashConversionCycle({ annualRevenue: cccRevenue, annualCogs: cccCogs, averageReceivables: cccReceivables, averageInventory: cccInventory, averagePayables: cccPayables }),
    [cccRevenue, cccCogs, cccReceivables, cccInventory, cccPayables],
  );
  const eoqRes = useActiveResult(tab === 'eoq',
    () => calcEconomicOrderQuantity({ annualDemand: eoqDemand, orderingCostPerOrder: eoqOrderingCost, holdingCostPerUnitPerYear: eoqHoldingCost, leadTimeDays: eoqLeadTime, safetyStock: eoqSafetyStock }),
    [eoqDemand, eoqOrderingCost, eoqHoldingCost, eoqLeadTime, eoqSafetyStock],
  );

  const fmt = (val: number, compact = false) =>
    formatCurrency(val, currency, privacyMode, compact, rates);
  const fmtPct = (val: number) => `${val < 0 ? '-' : ''}${Math.abs(val).toFixed(1)}%`;
  const debtPayoffLabel = tab === 'debt_payoff'
    ? Number.isFinite(debtRes.monthsToPayoff)
      ? `${debtRes.monthsToPayoff} bulan (${Math.floor(debtRes.monthsToPayoff / 12)} th ${debtRes.monthsToPayoff % 12} bln)`
      : debtBalance === 0 ? 'Sudah lunas' : 'Tidak melunasi'
    : '';
  const monthLabel = (months: number, fallback = 'Tidak tercapai') => Number.isFinite(months) ? `${months} bulan` : fallback;
  const normalizedCalcSearch = calcSearch.trim().toLowerCase();
  const visibleCalculators = React.useMemo(
    () => ALL_CALCULATORS.filter((item) => calcFilter === 'all' || item.group === calcFilter)
      .filter((item) => `${item.label} ${item.description}`.toLowerCase().includes(normalizedCalcSearch)),
    [calcFilter, normalizedCalcSearch],
  );
  const activeCalculator = ALL_CALCULATORS.find((item) => item.id === tab);

  return (
    <div className="space-y-6">
      <section data-tour="calculators-tabs" className="ios-card space-y-4 p-4 sm:p-5" aria-label="Katalog kalkulator">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">{ALL_CALCULATORS.length} kalkulator perencanaan</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Cari berdasarkan kebutuhan, lalu sesuaikan angkanya.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={calcSearch}
                onChange={(event) => setCalcSearch(event.target.value)}
                placeholder="Cari kalkulator..."
                aria-label="Cari kalkulator"
                className="ios-input w-full py-2.5 pl-9 pr-3 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex rounded-xl bg-black/[0.05] p-1 dark:bg-white/[0.07]" aria-label="Filter kategori kalkulator">
              {([
                ['all', 'Semua'],
                ['personal', 'Pribadi'],
                ['business', 'Bisnis'],
              ] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={calcFilter === id} onClick={() => setCalcFilter(id)} className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${calcFilter === id ? 'bg-white text-slate-900 shadow-xs dark:bg-[#2C2C2E] dark:text-white' : 'text-slate-500 dark:text-zinc-400'}`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        <div role="tablist" aria-label="Pilih Jenis Kalkulator Keuangan" className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {visibleCalculators.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`calc-tab-${item.id}`}
                  aria-controls="calc-panel"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`flex min-h-[62px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${active ? 'border-emerald-600 bg-emerald-600/10 dark:border-[#30D158] dark:bg-[#30D158]/12' : 'border-black/[0.06] hover:bg-black/[0.03] dark:border-white/[0.08] dark:hover:bg-white/[0.04]'}`}
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-emerald-600 text-white dark:bg-[#30D158] dark:text-black' : 'bg-black/[0.04] text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400'}`}><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0"><span className="block text-xs font-bold text-slate-900 dark:text-white">{item.label}</span><span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-zinc-400">{item.description}</span></span>
                </button>
              );
            })}
        </div>
        {visibleCalculators.length === 0 && (
          <p className="rounded-xl bg-black/[0.03] p-4 text-sm text-slate-500 dark:bg-white/[0.04] dark:text-zinc-400">Tidak ada kalkulator yang cocok. Coba kata kunci seperti “utang”, “margin”, “stok”, atau “tabungan”.</p>
        )}
      </section>

      <div id="calc-panel" role="tabpanel" aria-label={`Kalkulator ${activeCalculator?.label ?? ''}`} className="space-y-6">

      {/* 1. DANA DARURAT */}
      {tab === 'emergency' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Parameter Dana Darurat
            </h2>
            <div>
              <label htmlFor="ef-exp" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Pengeluaran Pokok Bulanan (IDR)
              </label>
              <input
                id="ef-exp"
                type="number"
                min="0"
                value={efExpense}
                onChange={(e) => setEfExpense(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ef-status" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Status Rumah Tangga
              </label>
              <select
                id="ef-status"
                value={efStatus}
                onChange={(e) => setEfStatus(e.target.value as HouseholdStatus)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="single">Lajang (Rekomendasi 3x)</option>
                <option value="married">Menikah Tanpa Tanggungan (Rekomendasi 6x)</option>
                <option value="dependents">Memiliki Tanggungan / Anak (9x–12x)</option>
              </select>
            </div>
            {efStatus === 'dependents' && (
              <div>
                <label htmlFor="ef-dep" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Jumlah Tanggungan
                </label>
                <input
                  id="ef-dep"
                  type="number"
                  min="1"
                  max="6"
                  value={efDependents}
                  onChange={(e) => setEfDependents(Number(e.target.value) || 1)}
                  className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            )}
            <div>
              <label htmlFor="ef-cur" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Dana Darurat Terkumpul Saat Ini (IDR)
              </label>
              <input
                id="ef-cur"
                type="number"
                min="0"
                value={efCurrent}
                onChange={(e) => setEfCurrent(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ef-save" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Alokasi Tabungan per Bulan (IDR)
              </label>
              <input
                id="ef-save"
                type="number"
                min="0"
                value={efMonthlySave}
                onChange={(e) => setEfMonthlySave(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-6">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Hasil Perhitungan Dana Darurat Ideal
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Target Ideal ({efRes.recommendedMonths} Bulan)
                </span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(efRes.targetFund)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Kekurangan (Gap)</span>
                <p
                  className={`mt-1 font-mono-num text-xl font-bold ${
                    efRes.gap === 0
                      ? 'text-emerald-600 dark:text-[#30D158]'
                      : 'text-amber-600 dark:text-[#FF9F0A]'
                  }`}
                >
                  {fmt(efRes.gap)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Estimasi Tercapai</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {efRes.gap === 0
                    ? 'Sudah Terpenuhi'
                    : Number.isFinite(efRes.monthsToGoal)
                    ? `${efRes.monthsToGoal} Bulan`
                    : '—'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                <span>Kesiapan Dana Darurat</span>
                <span className="font-mono-num font-semibold">{efRes.progressPct}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-[#30D158] transition-all duration-300"
                  style={{ width: `${efRes.progressPct}%` }}
                />
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Simpan dana darurat pada instrumen likuid berisiko rendah seperti Rekening Tabungan Terpisah atau Reksadana Pasar Uang (T+1).
              </p>
            </div>
          </section>
        </div>
      )}

      {/* 2. COMPOUND INTEREST / INVESTASI */}
      {tab === 'compound' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-4 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Simulasi Bunga Majemuk
            </h2>
            <div>
              <label htmlFor="ci-init" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Modal Awal (IDR)
              </label>
              <input
                id="ci-init"
                type="number"
                min="0"
                value={ciInitial}
                onChange={(e) => setCiInitial(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ci-mon" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Investasi Rutin per Bulan (IDR)
              </label>
              <input
                id="ci-mon"
                type="number"
                min="0"
                value={ciMonthly}
                onChange={(e) => setCiMonthly(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="ci-ret" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Return/Thn %
                </label>
                <input
                  id="ci-ret"
                  type="number"
                  step="0.5"
                  value={ciReturn}
                  onChange={(e) => setCiReturn(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ci-inf" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Inflasi %
                </label>
                <input
                  id="ci-inf"
                  type="number"
                  step="0.5"
                  value={ciInflation}
                  onChange={(e) => setCiInflation(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ci-yrs" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Durasi (Thn)
                </label>
                <input
                  id="ci-yrs"
                  type="number"
                  min="1"
                  max="45"
                  value={ciYears}
                  onChange={(e) => setCiYears(Number(e.target.value) || 1)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-8 space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Nilai Akhir Tahun ke-{ciYears}
                </span>
                <p className="mt-1 font-mono-num text-xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {fmt(ciRes.finalNominal)}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Daya beli riil: {fmt(ciRes.finalReal, true)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Total Modal Disetor</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(ciRes.totalPrincipal)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Keuntungan Majemuk</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-[#007AFF] dark:text-[#0A84FF]">
                  +{fmt(ciRes.totalInterest)}
                </p>
              </div>
            </div>

            {/* Stacked Growth Bar */}
            <div className="border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="mb-3 flex items-center gap-4 text-xs text-slate-600 dark:text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-400 dark:bg-zinc-600" />
                  Modal Pokok
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-[#30D158]" />
                  Imbal Hasil Majemuk
                </span>
              </div>
              <div className="flex h-44 items-end gap-1.5 pt-2">
                {ciRes.schedule.map((pt) => {
                  const maxTotal = Math.max(1, ciRes.finalNominal);
                  const totalPct = (pt.totalNominal / maxTotal) * 100;
                  const prinPct = (pt.principal / Math.max(1, pt.totalNominal)) * 100;
                  return (
                    <div key={pt.year} className="group flex flex-1 flex-col items-center gap-1 h-full justify-end">
                      <div
                        className="flex w-full flex-col justify-end overflow-hidden rounded-t-md"
                        style={{ height: `${Math.max(4, totalPct)}%` }}
                        title={`Thn ${pt.year}: ${fmt(pt.totalNominal)}`}
                      >
                        <div className="w-full bg-emerald-600 dark:bg-[#30D158]" style={{ height: `${100 - prinPct}%` }} />
                        <div className="w-full bg-slate-400 dark:bg-zinc-600" style={{ height: `${prinPct}%` }} />
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-500 dark:text-zinc-400">
                        {pt.year}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 3. KPR & CICILAN */}
      {tab === 'loan' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-4 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Simulasi KPR & Cicilan
            </h2>
            <div>
              <label htmlFor="loan-price" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Harga Properti / Aset (IDR)
              </label>
              <input
                id="loan-price"
                type="number"
                min="0"
                value={loanPrice}
                onChange={(e) => setLoanPrice(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="loan-dp" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  DP (%)
                </label>
                <input
                  id="loan-dp"
                  type="number"
                  min="0"
                  max="90"
                  value={loanDpPct}
                  onChange={(e) => setLoanDpPct(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="loan-rate" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Bunga %/Thn
                </label>
                <input
                  id="loan-rate"
                  type="number"
                  step="0.25"
                  value={loanRatePct}
                  onChange={(e) => setLoanRatePct(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="loan-yrs" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Tenor (Thn)
                </label>
                <input
                  id="loan-yrs"
                  type="number"
                  min="1"
                  max="35"
                  value={loanYears}
                  onChange={(e) => setLoanYears(Number(e.target.value) || 1)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="loan-inc" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Penghasilan Bulanan (untuk Cek DSR)
              </label>
              <input
                id="loan-inc"
                type="number"
                min="0"
                value={loanIncome}
                onChange={(e) => setLoanIncome(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-8 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Cicilan per Bulan</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(loanRes.monthlyPayment)}
                </p>
                <p
                  className={`text-xs font-semibold ${
                    loanRes.dsrStatus === 'safe'
                      ? 'text-emerald-600 dark:text-[#30D158]'
                      : loanRes.dsrStatus === 'caution'
                      ? 'text-amber-600 dark:text-[#FF9F0A]'
                      : 'text-[#FF3B30] dark:text-[#FF453A]'
                  }`}
                >
                  DSR {loanRes.dsrPct}% ({loanRes.dsrStatus === 'safe' ? 'Aman <= 30%' : loanRes.dsrStatus === 'caution' ? 'Waspada 30-40%' : 'Berat > 40%'})
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Pokok Pinjaman</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(loanRes.loanPrincipal)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Total Bunga Selama Tenor</span>
                <p className="mt-1 font-mono-num text-xl font-bold text-amber-600 dark:text-[#FF9F0A]">
                  {fmt(loanRes.totalInterest)}
                </p>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-black/[0.06] text-slate-500 dark:border-white/[0.08] dark:text-zinc-400">
                    <th className="py-2">Tahun</th>
                    <th className="py-2 text-right">Pokok Terbayar</th>
                    <th className="py-2 text-right">Bunga Terbayar</th>
                    <th className="py-2 text-right">Sisa Pinjaman</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {loanRes.schedule.map((row) => (
                    <tr key={row.year} className="hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                      <td className="py-2 font-mono-num font-medium text-slate-900 dark:text-white">Thn {row.year}</td>
                      <td className="py-2 text-right font-mono-num text-slate-700 dark:text-zinc-300">{fmt(row.principalPaid)}</td>
                      <td className="py-2 text-right font-mono-num text-slate-500 dark:text-zinc-400">{fmt(row.interestPaid)}</td>
                      <td className="py-2 text-right font-mono-num font-semibold text-slate-900 dark:text-white">{fmt(row.remainingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 4. DANA PENSIUN */}
      {tab === 'retirement' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Perencanaan Dana Pensiun (FIRE)
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ret-age-now" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Usia Sekarang
                </label>
                <input
                  id="ret-age-now"
                  type="number"
                  min="18"
                  max="70"
                  value={retAgeNow}
                  onChange={(e) => setRetAgeNow(Number(e.target.value) || 25)}
                  className="ios-input mt-1.5 w-full px-3 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ret-age-target" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Target Usia Pensiun
                </label>
                <input
                  id="ret-age-target"
                  type="number"
                  min="25"
                  max="80"
                  value={retAgeTarget}
                  onChange={(e) => setRetAgeTarget(Number(e.target.value) || 55)}
                  className="ios-input mt-1.5 w-full px-3 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ret-exp" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Biaya Hidup Pensiun (Nilai Uang Saat Ini/Bln)
              </label>
              <input
                id="ret-exp"
                type="number"
                min="0"
                value={retExpense}
                onChange={(e) => setRetExpense(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="ret-sav" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Dana Pensiun / Investasi Saat Ini (IDR)
              </label>
              <input
                id="ret-sav"
                type="number"
                min="0"
                value={retSavings}
                onChange={(e) => setRetSavings(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="ret-r" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Return %
                </label>
                <input
                  id="ret-r"
                  type="number"
                  step="0.5"
                  value={retReturn}
                  onChange={(e) => setRetReturn(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ret-i" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Inflasi %
                </label>
                <input
                  id="ret-i"
                  type="number"
                  step="0.5"
                  value={retInflation}
                  onChange={(e) => setRetInflation(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ret-swr" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  SWR %
                </label>
                <input
                  id="ret-swr"
                  type="number"
                  step="0.5"
                  min="2"
                  max="8"
                  value={retSwr}
                  onChange={(e) => setRetSwr(Number(e.target.value) || 4)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Proyeksi Kebutuhan Pensiun ({retRes.yearsToRetire} Tahun Lagi)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Total Dana Pensiun Dibutuhkan (SWR {retSwr}%)
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  {fmt(retRes.targetCorpus)}
                </p>
              </div>
              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Investasi Bulanan yang Diperlukan
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {fmt(retRes.requiredMonthlyInvestment)}/bln
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Biaya Hidup Bulanan Saat Usia {retAgeTarget} Thn (Terinflasi)
                </span>
                <p className="mt-1 font-mono-num text-lg font-semibold text-slate-900 dark:text-white">
                  {fmt(retRes.futureMonthlyExpense)}/bln
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Proyeksi Nilai Dana Saat Ini di Usia Pensiun
                </span>
                <p className="mt-1 font-mono-num text-lg font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                  {fmt(retRes.projectedExistingSavings)}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 5. DANA PENDIDIKAN */}
      {tab === 'education' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Kalkulator Dana Pendidikan
            </h2>
            <div>
              <label htmlFor="edu-cost" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Biaya Pendidikan Saat Ini (IDR)
              </label>
              <input
                id="edu-cost"
                type="number"
                min="0"
                value={eduCost}
                onChange={(e) => setEduCost(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="edu-ex" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Dana Tersedia Saat Ini (IDR)
              </label>
              <input
                id="edu-ex"
                type="number"
                min="0"
                value={eduExisting}
                onChange={(e) => setEduExisting(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="edu-yrs" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Sisa Tahun
                </label>
                <input
                  id="edu-yrs"
                  type="number"
                  min="1"
                  max="25"
                  value={eduYears}
                  onChange={(e) => setEduYears(Number(e.target.value) || 1)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="edu-inf" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Inflasi %
                </label>
                <input
                  id="edu-inf"
                  type="number"
                  step="0.5"
                  value={eduInfl}
                  onChange={(e) => setEduInfl(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="edu-ret" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Return %
                </label>
                <input
                  id="edu-ret"
                  type="number"
                  step="0.5"
                  value={eduReturn}
                  onChange={(e) => setEduReturn(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-2.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Estimasi Dana Pendidikan ({eduYears} Tahun Mendatang)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Proyeksi Biaya di Tahun ke-{eduYears}
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  {fmt(eduRes.futureCost)}
                </p>
              </div>
              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Setoran Bulanan yang Dibutuhkan
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {fmt(eduRes.requiredMonthlySaving)}/bln
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Proyeksi Dana Awal Berkembang
                </span>
                <p className="mt-1 font-mono-num text-lg font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                  {fmt(eduRes.projectedExisting)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Kekurangan Dana (Shortfall)</span>
                <p className="mt-1 font-mono-num text-lg font-semibold text-slate-900 dark:text-white">
                  {fmt(eduRes.shortfall)}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 6. ZAKAT & PPH 21 */}
      {tab === 'zakat_tax' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Parameter Zakat & Pajak (PPh 21)
            </h2>
            <div>
              <label htmlFor="zt-inc" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Penghasilan Bruto per Bulan (IDR)
              </label>
              <input
                id="zt-inc"
                type="number"
                min="0"
                value={ztIncome}
                onChange={(e) => setZtIncome(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="zt-wealth" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Total Harta Bersih Tersimpan (1 Tahun / Haul)
              </label>
              <input
                id="zt-wealth"
                type="number"
                min="0"
                value={ztWealth}
                onChange={(e) => setZtWealth(Number(e.target.value) || 0)}
                className="ios-input mt-1.5 w-full px-3.5 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="zt-gold" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Harga Emas/gram (IDR)
                </label>
                <input
                  id="zt-gold"
                  type="number"
                  min="0"
                  value={ztGoldPrice}
                  onChange={(e) => setZtGoldPrice(Number(e.target.value) || 0)}
                  className="ios-input mt-1.5 w-full px-3 py-2.5 font-mono-num text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="zt-ptkp" className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Status PTKP
                </label>
                <select
                  id="zt-ptkp"
                  value={ztPtkp}
                  onChange={(e) => setZtPtkp(e.target.value as typeof ztPtkp)}
                  className="ios-input mt-1.5 w-full px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                >
                  <option value="TK/0">TK/0 (Lajang)</option>
                  <option value="K/0">K/0 (Menikah)</option>
                  <option value="K/1">K/1 (1 Tanggungan)</option>
                  <option value="K/2">K/2 (2 Tanggungan)</option>
                  <option value="K/3">K/3 (3 Tanggungan)</option>
                </select>
              </div>
            </div>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Hasil Perhitungan Zakat (2.5%) & Estimasi PPh 21
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Zakat Penghasilan (2.5% / Bln)
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {fmt(ztRes.zakatIncomeMonthly)}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  {ztRes.isZakatIncomeObligatory
                    ? `Wajib Zakat (Melebihi nisab ${fmt(ztRes.nisabMonthly, true)}/bln)`
                    : `Belum wajib nisab (${fmt(ztRes.nisabMonthly, true)}/bln)`}
                </p>
              </div>

              <div className="border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Zakat Maal Harta (2.5% / Thn)
                </span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {fmt(ztRes.zakatMaalYearly)}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Nisab 85g emas: {fmt(ztRes.nisabYearly, true)}/tahun
                </p>
              </div>

              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Estimasi PPh 21 Bulanan (UU HPP)
                </span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(ztRes.estimatedMonthlyPph21)}/bln
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Tarif efektif {ztRes.effectiveTaxRatePct}% dari penghasilan bruto
                </p>
              </div>

              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Estimasi PPh 21 Tahunan (PKP {fmt(ztRes.pkpAnnual, true)})
                </span>
                <p className="mt-1 font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {fmt(ztRes.estimatedAnnualPph21)}/thn
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  PTKP {ztPtkp}: {fmt(ztRes.ptkpAnnual, true)}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === 'debt_payoff' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-4 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Simulasi Pelunasan Utang</h2>
            <NumberField id="debt-balance" label="Sisa Pokok Utang (IDR)" value={debtBalance} onChange={setDebtBalance} step={100000} />
            <NumberField id="debt-rate" label="Bunga Tetap per Tahun (%)" value={debtRate} onChange={setDebtRate} max={100} step={0.25} />
            <NumberField id="debt-payment" label="Pembayaran per Bulan (IDR)" value={debtPayment} onChange={setDebtPayment} step={100000} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Mengasumsikan bunga bulanan tetap dan tanpa denda, biaya tambahan, atau perubahan suku bunga.
            </p>
          </section>

          <section className="ios-card p-6 lg:col-span-8 space-y-5">
            {debtBalance > 0 && debtPayment <= debtBalance * debtRate / 100 / 12 && (
              <div role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-xs font-semibold text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
                Pembayaran belum mencukupi untuk menutup bunga bulanan. Naikkan cicilan agar saldo utang dapat menurun.
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Estimasi Waktu Lunas</span>
                <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{debtPayoffLabel}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Total Pembayaran</span>
                <p className="mt-1 font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                  {Number.isFinite(debtRes.monthsToPayoff) ? fmt(debtRes.totalPayment) : '—'}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Total Bunga</span>
                <p className="mt-1 font-mono-num text-lg font-bold text-amber-600 dark:text-[#FF9F0A]">
                  {Number.isFinite(debtRes.monthsToPayoff) ? fmt(debtRes.totalInterest) : '—'}
                </p>
              </div>
            </div>

            {debtRes.schedule.length > 0 ? (
              <div className="max-h-72 overflow-y-auto border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/[0.06] text-slate-500 dark:border-white/[0.08] dark:text-zinc-400">
                      <th className="py-2">Bulan</th><th className="py-2 text-right">Cicilan</th><th className="py-2 text-right">Pokok</th><th className="py-2 text-right">Bunga</th><th className="py-2 text-right">Sisa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {debtRes.schedule.slice(0, 12).map((row) => (
                      <tr key={row.month}>
                        <td className="py-2 font-mono-num">{row.month}</td>
                        <td className="py-2 text-right font-mono-num">{fmt(row.payment)}</td>
                        <td className="py-2 text-right font-mono-num">{fmt(row.principal)}</td>
                        <td className="py-2 text-right font-mono-num">{fmt(row.interest)}</td>
                        <td className="py-2 text-right font-mono-num font-semibold">{fmt(row.remainingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {debtRes.schedule.length > 12 && <p className="pt-3 text-[11px] text-slate-500 dark:text-zinc-400">Menampilkan 12 bulan pertama dari simulasi.</p>}
              </div>
            ) : (
              <p className="border-t border-black/[0.06] pt-5 text-xs text-slate-500 dark:border-white/[0.08] dark:text-zinc-400">
                {debtBalance === 0 ? 'Tidak ada sisa utang yang perlu dilunasi.' : 'Belum ada jadwal karena pembayaran tidak menurunkan pokok utang.'}
              </p>
            )}
          </section>
        </div>
      )}

      {tab === 'break_even' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Parameter Break-Even</h2>
            <NumberField id="be-fixed" label="Biaya Tetap per Bulan (IDR)" value={beFixed} onChange={setBeFixed} step={100000} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="be-variable" label="Biaya Variabel / Unit" value={beVariable} onChange={setBeVariable} step={1000} />
              <NumberField id="be-price" label="Harga Jual / Unit" value={bePrice} onChange={setBePrice} step={1000} />
            </div>
            <NumberField id="be-units" label="Target Volume Penjualan / Bulan" value={beUnits} onChange={setBeUnits} step={10} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Biaya variabel hanya mencakup biaya yang berubah seiring jumlah unit, seperti bahan baku dan kemasan.
            </p>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            {beRes.contributionMarginPerUnit <= 0 && (
              <div role="alert" className="rounded-2xl bg-red-500/10 px-4 py-3 text-xs font-semibold text-[#FF3B30] dark:bg-[#FF453A]/15 dark:text-[#FF453A]">
                Harga jual harus lebih tinggi dari biaya variabel. Pada kondisi ini setiap penjualan menambah kerugian.
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Unit untuk Break-Even</span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
                  {Number.isFinite(beRes.breakEvenUnits) ? `${beRes.breakEvenUnits.toLocaleString('id-ID')} unit` : 'Tidak tercapai'}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Omzet Break-Even</span>
                <p className="mt-1 font-mono-num text-2xl font-bold text-emerald-600 dark:text-[#30D158]">
                  {Number.isFinite(beRes.breakEvenRevenue) ? fmt(beRes.breakEvenRevenue) : '—'}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Kontribusi per Unit</span>
                <p className={`mt-1 font-mono-num text-lg font-bold ${beRes.contributionMarginPerUnit > 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                  {fmt(beRes.contributionMarginPerUnit)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Laba pada Volume Target</span>
                <p className={`mt-1 font-mono-num text-lg font-bold ${beRes.currentProfit >= 0 ? 'text-emerald-600 dark:text-[#30D158]' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                  {fmt(beRes.currentProfit)}
                </p>
              </div>
            </div>
            <div className="border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300">
                <span>Margin of Safety</span>
                <span className="font-mono-num font-semibold">{Number.isFinite(beRes.marginOfSafetyPct) ? fmtPct(beRes.marginOfSafetyPct) : '—'}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                Persentase penjualan yang dapat menurun sebelum bisnis mencapai titik impas. Nilai negatif berarti volume target masih di bawah break-even.
              </p>
            </div>
          </section>
        </div>
      )}

      {tab === 'business_profit' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Parameter Laba Bisnis</h2>
            <NumberField id="bp-revenue" label="Pendapatan / Omzet (IDR)" value={bpRevenue} onChange={setBpRevenue} step={100000} />
            <NumberField id="bp-cogs" label="Harga Pokok Penjualan / HPP (IDR)" value={bpCogs} onChange={setBpCogs} step={100000} />
            <NumberField id="bp-opex" label="Biaya Operasional (IDR)" value={bpOpex} onChange={setBpOpex} step={100000} />
            <NumberField id="bp-tax" label="Tarif Pajak atas Laba (%)" value={bpTax} onChange={setBpTax} max={100} step={0.5} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Pajak hanya dihitung ketika laba operasional positif. Kerugian tidak menghasilkan kredit pajak dalam simulasi ini.
            </p>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Laba Kotor</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${bpRes.grossProfit >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>{fmt(bpRes.grossProfit)}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Margin {fmtPct(bpRes.grossMarginPct)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Laba Operasional</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${bpRes.operatingProfit >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>{fmt(bpRes.operatingProfit)}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Setelah biaya operasional</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Laba Bersih</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${bpRes.netProfit >= 0 ? 'text-emerald-600 dark:text-[#30D158]' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>{fmt(bpRes.netProfit)}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Margin {fmtPct(bpRes.netMarginPct)}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">
              Laba kotor = omzet − HPP. Laba operasional = laba kotor − biaya operasional. Laba bersih = laba operasional − pajak positif.
            </div>
            {bpRevenue === 0 && <p className="text-xs text-slate-500 dark:text-zinc-400">Margin belum dapat dihitung karena omzet masih nol.</p>}
          </section>
        </div>
      )}

      {tab === 'investment_return' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card p-6 lg:col-span-5 space-y-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Parameter Return Investasi</h2>
            <NumberField id="ir-initial" label="Modal Awal (IDR)" value={irInitial} onChange={setIrInitial} step={100000} />
            <NumberField id="ir-final" label="Nilai Investasi Akhir (IDR)" value={irFinal} onChange={setIrFinal} step={100000} />
            <NumberField id="ir-years" label="Jangka Waktu (Tahun)" value={irYears} onChange={setIrYears} max={100} step={1} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
              Cocok untuk investasi sekali tanam tanpa setoran atau penarikan di tengah periode. CAGR mengabaikan risiko dan volatilitas.
            </p>
          </section>

          <section className="ios-card p-6 lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Total Keuntungan / Kerugian</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${irRes.totalReturn >= 0 ? 'text-emerald-600 dark:text-[#30D158]' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>{fmt(irRes.totalReturn)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">Return Total</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${irRes.returnPct >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                  {irInitial > 0 ? fmtPct(irRes.returnPct) : '—'}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-zinc-400">CAGR per Tahun</span>
                <p className={`mt-1 font-mono-num text-xl font-bold ${irRes.annualizedReturnPct >= 0 ? 'text-slate-900 dark:text-white' : 'text-[#FF3B30] dark:text-[#FF453A]'}`}>
                  {irInitial > 0 && irYears > 0 ? fmtPct(irRes.annualizedReturnPct) : '—'}
                </p>
              </div>
            </div>
            <div className="border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                {irInitial === 0
                  ? 'Masukkan modal awal untuk menghitung persentase return.'
                  : irYears === 0
                  ? 'Masukkan durasi lebih dari nol tahun untuk menghitung CAGR.'
                  : irRes.totalReturn < 0
                  ? 'Investasi mengalami kerugian nominal. Evaluasi risiko, likuiditas, dan horizon waktu sebelum mengambil keputusan.'
                  : 'Return historis bukan jaminan hasil di masa depan. Gunakan simulasi sebagai salah satu bahan pertimbangan.'}
              </p>
            </div>
          </section>
        </div>
      )}

      {tab === 'savings_goal' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Rencana Target Tabungan</h2>
            <NumberField id="sg-target" label="Target nominal hari ini (IDR)" value={sgTarget} onChange={setSgTarget} step={1000000} />
            <NumberField id="sg-current" label="Tabungan saat ini (IDR)" value={sgCurrent} onChange={setSgCurrent} step={1000000} />
            <NumberField id="sg-monthly" label="Setoran bulanan (IDR)" value={sgMonthly} onChange={setSgMonthly} step={100000} />
            <NumberField id="sg-years" label="Jangka waktu (tahun)" value={sgYears} onChange={setSgYears} min={1} max={50} />
            <NumberField id="sg-return" label="Return tahunan (%)" value={sgReturn} onChange={setSgReturn} max={100} step={0.5} />
            <NumberField id="sg-inflation" label="Inflasi tahunan (%)" value={sgInflation} onChange={setSgInflation} max={100} step={0.5} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Target naik mengikuti inflasi. Setoran dianggap dikirim di akhir setiap bulan.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Target di masa depan" value={fmt(sgRes.futureTarget)} />
              <ResultStat label="Proyeksi tabungan" value={fmt(sgRes.projectedSavings)} positive={sgRes.gap === 0} />
              <ResultStat label="Kekurangan proyeksi" value={fmt(sgRes.gap)} positive={sgRes.gap === 0} />
              <ResultStat label="Setoran bulanan diperlukan" value={fmt(sgRes.requiredMonthlySaving)} />
              <ResultStat label="Waktu mencapai target" value={monthLabel(sgRes.monthsToGoal)} />
              <ResultStat label="Progress proyeksi" value={`${sgRes.progressPct}%`} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Gunakan hasil sebagai simulasi, bukan jaminan. Return dapat berubah dan biaya hidup mungkin berbeda dari asumsi inflasi.</p>
          </section>
        </div>
      )}

      {tab === 'inflation' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Daya Beli & Inflasi</h2>
            <NumberField id="inf-amount" label="Nominal uang hari ini (IDR)" value={infAmount} onChange={setInfAmount} step={1000000} />
            <NumberField id="inf-rate" label="Inflasi tahunan (%)" value={infRate} onChange={setInfRate} max={100} step={0.5} />
            <NumberField id="inf-years" label="Jangka waktu (tahun)" value={infYears} onChange={setInfYears} max={100} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Menghitung nilai nominal yang sama dan daya beli riil pada tingkat inflasi konstan.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Biaya setara di masa depan" value={fmt(infRes.futureCost)} />
              <ResultStat label="Daya beli uang tersebut" value={fmt(infRes.purchasingPower)} />
              <ResultStat label="Daya beli berkurang" value={fmtPct(infRes.lostPurchasingPowerPct)} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Contoh: uang hari ini yang dibiarkan tanpa investasi akan kehilangan daya beli ketika harga barang naik.</p>
          </section>
        </div>
      )}

      {tab === 'vehicle' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Total Biaya Kendaraan</h2>
            <NumberField id="vc-price" label="Harga kendaraan (IDR)" value={vcPrice} onChange={setVcPrice} step={1000000} />
            <NumberField id="vc-dp" label="Uang muka (%)" value={vcDp} onChange={setVcDp} max={100} />
            <NumberField id="vc-rate" label="Bunga tahunan (%)" value={vcRate} onChange={setVcRate} max={100} step={0.5} />
            <NumberField id="vc-years" label="Tenor (tahun)" value={vcYears} onChange={setVcYears} min={1} max={10} />
            <NumberField id="vc-distance" label="Jarak per bulan (km)" value={vcDistance} onChange={setVcDistance} step={100} />
            <NumberField id="vc-fuel" label="Biaya bahan bakar per km (IDR)" value={vcFuel} onChange={setVcFuel} step={500} />
            <NumberField id="vc-maintenance" label="Perawatan per tahun (IDR)" value={vcMaintenance} onChange={setVcMaintenance} step={100000} />
            <NumberField id="vc-insurance" label="Asuransi per tahun (IDR)" value={vcInsurance} onChange={setVcInsurance} step={100000} />
            <NumberField id="vc-tax" label="Pajak per tahun (IDR)" value={vcTax} onChange={setVcTax} step={100000} />
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Pokok pembiayaan" value={fmt(vcRes.loanPrincipal)} />
              <ResultStat label="Angsuran per bulan" value={fmt(vcRes.monthlyLoanPayment)} />
              <ResultStat label="BBM per bulan" value={fmt(vcRes.monthlyFuelCost)} />
              <ResultStat label="Total biaya per bulan" value={fmt(vcRes.totalMonthlyCost)} />
            </div>
            <ResultStat label="Total biaya kepemilikan selama tenor" value={fmt(vcRes.totalOwnershipCost)} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Termasuk uang muka, angsuran, BBM, perawatan, asuransi, dan pajak. Belum termasuk parkir, tol, serta nilai jual kembali.</p>
          </section>
        </div>
      )}

      {tab === 'freelance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Tarif Freelance</h2>
            <NumberField id="fl-income" label="Target penghasilan bersih per tahun (IDR)" value={flIncome} onChange={setFlIncome} step={1000000} />
            <NumberField id="fl-expenses" label="Biaya bisnis per tahun (IDR)" value={flExpenses} onChange={setFlExpenses} step={1000000} />
            <NumberField id="fl-hours" label="Jam billable per minggu" value={flHours} onChange={setFlHours} min={1} max={80} />
            <NumberField id="fl-weeks" label="Minggu kerja per tahun" value={flWeeks} onChange={setFlWeeks} min={1} max={52} />
            <NumberField id="fl-tax" label="Cadangan pajak (%)" value={flTax} onChange={setFlTax} max={90} step={0.5} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Hanya jam yang dapat ditagih ke klien yang dimasukkan, bukan total jam kerja administrasi.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Tarif minimum per jam" value={fmt(flRes.hourlyRate)} />
              <ResultStat label="Target omzet bulanan" value={fmt(flRes.monthlyGrossTarget)} />
              <ResultStat label="Jam billable per tahun" value={`${flRes.annualBillableHours} jam`} />
            </div>
            <ResultStat label="Tarif efektif setelah biaya & pajak" value={fmt(flRes.effectiveHourlyRate)} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Tambahkan margin untuk hari libur, klien telat bayar, dan proyek revisi. Cadangan pajak adalah asumsi, bukan perhitungan PPh final.</p>
          </section>
        </div>
      )}

      {tab === 'runway' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Runway Kas Bisnis</h2>
            <NumberField id="run-cash" label="Kas tersedia (IDR)" value={runCash} onChange={setRunCash} step={1000000} />
            <NumberField id="run-fixed" label="Biaya tetap bulanan (IDR)" value={runFixed} onChange={setRunFixed} step={1000000} />
            <NumberField id="run-variable" label="Biaya variabel bulanan (IDR)" value={runVariable} onChange={setRunVariable} step={1000000} />
            <NumberField id="run-revenue" label="Pendapatan kas bulanan (IDR)" value={runRevenue} onChange={setRunRevenue} step={1000000} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Gunakan arus kas aktual, bukan laba akuntansi. Model ini mengasumsikan biaya dan pendapatan relatif stabil.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Konsumsi kas bersih" value={fmt(runRes.netMonthlyBurn)} />
              <ResultStat label="Runway" value={Number.isFinite(runRes.runwayMonths) ? `${runRes.runwayMonths} bulan` : 'Kas tidak habis'} positive={Number.isFinite(runRes.runwayMonths)} />
              <ResultStat label="Cadangan kas 6 bulan" value={fmt(runRes.minimumCashRequired)} />
            </div>
            <ResultStat label="Perkiraan kas akhir tahun" value={fmt(runRes.cashAtYearEnd)} positive={runRes.cashAtYearEnd >= 0} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Runway tak terbatas berarti pendapatan menutupi biaya pada asumsi saat ini, bukan bahwa usaha bebas risiko.</p>
          </section>
        </div>
      )}

      {tab === 'roi' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">ROI Bisnis</h2>
            <NumberField id="roi-initial" label="Investasi awal (IDR)" value={roiInitial} onChange={setRoiInitial} step={1000000} />
            <NumberField id="roi-final" label="Nilai aset / penjualan akhir (IDR)" value={roiFinal} onChange={setRoiFinal} step={1000000} />
            <NumberField id="roi-profit" label="Arus kas bersih per tahun (IDR)" value={roiProfit} onChange={setRoiProfit} step={1000000} />
            <NumberField id="roi-years" label="Jangka waktu (tahun)" value={roiYears} onChange={setRoiYears} min={1} max={50} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Arus kas dikatakan terjadi rata-rata setiap tahun dan tidak didiskontokan.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Total keuntungan" value={fmt(roiRes.netProfit)} positive={roiRes.netProfit >= 0} />
              <ResultStat label="ROI total" value={fmtPct(roiRes.roiPct)} positive={roiRes.roiPct >= 0} />
              <ResultStat label="ROI setara per tahun" value={fmtPct(roiRes.annualizedRoiPct)} positive={roiRes.annualizedRoiPct >= 0} />
            </div>
            <ResultStat label="Estimasi balik modal" value={monthLabel(roiRes.paybackMonths)} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">ROI tidak memperhitungkan nilai waktu uang. Untuk keputusan besar, bandingkan juga NPV dan IRR.</p>
          </section>
        </div>
      )}

      {tab === 'pricing' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Harga Jual Berbasis Margin</h2>
            <NumberField id="price-cost" label="Biaya per unit (IDR)" value={priceCost} onChange={setPriceCost} step={1000} />
            <NumberField id="price-margin" label="Target margin penjualan (%)" value={priceMargin} onChange={setPriceMargin} max={95} step={0.5} />
            <NumberField id="price-tax" label="Pajak penjualan (%)" value={priceTax} onChange={setPriceTax} max={100} step={0.5} />
            <NumberField id="price-fee" label="Komisi platform / pembayaran (%)" value={priceFee} onChange={setPriceFee} max={100} step={0.5} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Margin dihitung dari harga jual, bukan dari harga pokok.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Harga jual minimum" value={Number.isFinite(priceRes.sellingPrice) ? fmt(priceRes.sellingPrice) : 'Tidak feasible'} />
              <ResultStat label="Kontribusi per unit" value={fmt(priceRes.contributionPerUnit)} positive={priceRes.contributionPerUnit > 0} />
              <ResultStat label="Markup atas biaya" value={fmtPct(priceRes.markupPct)} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Harga minimum tidak mencakup target laba bersih perusahaan. Jika total margin dan potongan mencapai 100%, harga jual tidak dapat memenuhi target.</p>
          </section>
        </div>
      )}

      {tab === 'customer' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">CAC & LTV Pelanggan</h2>
            <NumberField id="ce-marketing" label="Belanja akuisisi (IDR)" value={ceMarketing} onChange={setCeMarketing} step={1000000} />
            <NumberField id="ce-customers" label="Pelanggan baru" value={ceCustomers} onChange={setCeCustomers} min={1} step={1} />
            <NumberField id="ce-aov" label="Nilai pesanan rata-rata (IDR)" value={ceAov} onChange={setCeAov} step={10000} />
            <NumberField id="ce-frequency" label="Pembelian per tahun" value={ceFrequency} onChange={setCeFrequency} step={0.5} />
            <NumberField id="ce-margin" label="Margin kotor (%)" value={ceMargin} onChange={setCeMargin} max={100} step={0.5} />
            <NumberField id="ce-lifetime" label="Masa hidup pelanggan (bulan)" value={ceLifetime} onChange={setCeLifetime} min={1} max={120} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">LTV disederhanakan dari margin kotor kali frekuensi pembelian selama masa hidup pelanggan.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="CAC per pelanggan" value={fmt(ceRes.cac)} />
              <ResultStat label="LTV per pelanggan" value={fmt(ceRes.ltv)} />
              <ResultStat label="Rasio LTV : CAC" value={`${ceRes.ltvCacRatio}×`} positive={ceRes.ltvCacRatio >= 3} />
            </div>
            <ResultStat label="Waktu balik CAC" value={monthLabel(ceRes.paybackMonths)} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Rasio LTV:CAC sekitar 3× sering dipakai sebagai acuan, tetapi kecocokan pasar, retensi, dan arus kas tetap perlu diperiksa.</p>
          </section>
        </div>
      )}

      {tab === 'insurance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Kebutuhan Asuransi Jiwa</h2>
            <NumberField id="ins-income" label="Penghasilan tahunan (IDR)" value={insIncome} onChange={setInsIncome} step={10000000} />
            <NumberField id="ins-years" label="Lama penggantian penghasilan (tahun)" value={insYears} onChange={setInsYears} max={50} />
            <NumberField id="ins-debt" label="Total utang yang harus dilunasi (IDR)" value={insDebt} onChange={setInsDebt} step={10000000} />
            <NumberField id="ins-education" label="Dana pendidikan keluarga (IDR)" value={insEducation} onChange={setInsEducation} step={10000000} />
            <NumberField id="ins-final" label="Biaya pemakaman dan administrasi (IDR)" value={insFinal} onChange={setInsFinal} step={10000000} />
            <NumberField id="ins-assets" label="Aset likuid yang dapat digunakan (IDR)" value={insAssets} onChange={setInsAssets} step={10000000} />
            <NumberField id="ins-coverage" label="Asuransi jiwa yang sudah dimiliki (IDR)" value={insCoverage} onChange={setInsCoverage} step={10000000} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Metode DIME: utang, penggantian penghasilan, pendidikan, dan biaya akhir. Penghasilan dianggap tetap dan belum memperhitungkan inflasi.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Total kebutuhan keluarga" value={fmt(insRes.totalNeed)} />
              <ResultStat label="Tambahan perlindungan diperlukan" value={fmt(insRes.additionalCoverage)} positive={insRes.additionalCoverage === 0} />
              <ResultStat label="Penggantian penghasilan" value={fmt(insRes.incomeReplacementNeed)} />
              <ResultStat label="Aset dan asuransi tersedia" value={fmt(insRes.availableOffset)} />
            </div>
            <div className="space-y-2 border-t border-black/[0.06] pt-5 dark:border-white/[0.08]">
              <div className="flex justify-between text-xs font-medium text-slate-700 dark:text-zinc-300"><span>Kebutuhan yang sudah tertutup</span><span className="font-mono-num">{insRes.coveragePct}%</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.08]"><div className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-[#30D158]" style={{ width: `${insRes.coveragePct}%` }} /></div>
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Gunakan hasil sebagai titik awal, lalu sesuaikan dengan jumlah tanggungan, kebutuhan bulanan, dan dana darurat keluarga.</p>
          </section>
        </div>
      )}

      {tab === 'rent_buy' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-6">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Perbandingan Sewa vs Beli Rumah</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField id="rb-rent" label="Sewa per bulan (IDR)" value={rbRent} onChange={setRbRent} step={100000} />
              <NumberField id="rb-price" label="Harga rumah (IDR)" value={rbPrice} onChange={setRbPrice} step={10000000} />
              <NumberField id="rb-dp" label="Uang muka (%)" value={rbDownPayment} onChange={setRbDownPayment} max={100} />
              <NumberField id="rb-rate" label="Bunga KPR per tahun (%)" value={rbRate} onChange={setRbRate} max={100} step={0.25} />
              <NumberField id="rb-loan-years" label="Tenor KPR (tahun)" value={rbLoanYears} onChange={setRbLoanYears} min={1} max={40} />
              <NumberField id="rb-holding-years" label="Rencana menempati (tahun)" value={rbHoldingYears} onChange={setRbHoldingYears} min={1} max={30} />
              <NumberField id="rb-maintenance" label="Perawatan per tahun (% harga)" value={rbMaintenance} onChange={setRbMaintenance} max={100} step={0.1} />
              <NumberField id="rb-tax" label="Pajak properti per tahun (% harga)" value={rbPropertyTax} onChange={setRbPropertyTax} max={100} step={0.1} />
              <NumberField id="rb-buying-cost" label="Biaya beli (% harga)" value={rbBuyingCost} onChange={setRbBuyingCost} max={100} step={0.5} />
              <NumberField id="rb-selling-cost" label="Biaya jual (% nilai jual)" value={rbSellingCost} onChange={setRbSellingCost} max={100} step={0.5} />
              <NumberField id="rb-property-growth" label="Kenaikan harga rumah per tahun (%)" value={rbPropertyGrowth} onChange={setRbPropertyGrowth} max={100} step={0.5} />
              <NumberField id="rb-rent-growth" label="Kenaikan sewa per tahun (%)" value={rbRentGrowth} onChange={setRbRentGrowth} max={100} step={0.5} />
              <NumberField id="rb-return" label="Return alternatif uang muka (%)" value={rbAlternativeReturn} onChange={setRbAlternativeReturn} max={100} step={0.5} />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Biaya beli mencakup uang muka, angsuran, perawatan, pajak, dan biaya transaksi, dikurangi nilai jual bersih serta ditambah biaya kesempatan uang muka.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Angsuran KPR per bulan" value={fmt(rbRes.monthlyMortgage)} />
              <ResultStat label="Total sewa selama hunian" value={fmt(rbRes.totalRent)} />
              <ResultStat label="Biaya kepemilikan bersih" value={fmt(rbRes.netOwnershipCost)} />
              <ResultStat label="Selisih hemat jika membeli" value={fmt(rbRes.ownershipAdvantage)} positive={rbRes.ownershipAdvantage > 0} />
              <ResultStat label="Titik impas" value={Number.isFinite(rbRes.breakEvenYears) ? `${rbRes.breakEvenYears} tahun` : 'Tidak tercapai'} />
              <ResultStat label="Pilihan lebih hemat" value={rbRes.cheaperOption === 'buy' ? 'Beli rumah' : rbRes.cheaperOption === 'rent' ? 'Sewa rumah' : 'Setara'} positive={rbRes.cheaperOption === 'buy'} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Simulasi tidak mencakup risiko likuiditas, perubahan suku bunga, renovasi besar, atau perbedaan kebutuhan keluarga. Kenaikan harga properti dan sewa bukan jaminan.</p>
          </section>
        </div>
      )}

      {tab === 'npv_irr' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">NPV & IRR Investasi</h2>
            <NumberField id="npv-initial" label="Investasi awal (IDR)" value={npvInitial} onChange={setNpvInitial} step={10000000} />
            <NumberField id="npv-cash-flow" label="Arus kas bersih per tahun (IDR)" value={npvCashFlow} onChange={setNpvCashFlow} step={10000000} />
            <NumberField id="npv-years" label="Jangka waktu (tahun)" value={npvYears} onChange={setNpvYears} min={1} max={50} />
            <NumberField id="npv-discount" label="Tingkat diskonto per tahun (%)" value={npvDiscount} onChange={setNpvDiscount} max={100} step={0.5} />
            <NumberField id="npv-terminal" label="Nilai residual di tahun akhir (IDR)" value={npvTerminal} onChange={setNpvTerminal} step={10000000} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Arus kas tahunan dianggap terjadi di akhir setiap tahun. Cocok untuk proyek dengan arus kas relatif stabil.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Nilai sekarang bersih (NPV)" value={fmt(npvRes.npv)} positive={npvRes.npv >= 0} />
              <ResultStat label="Tingkat imbal hasil internal (IRR)" value={npvRes.irrPct === null ? 'Tidak terdefinisi' : fmtPct(npvRes.irrPct)} />
              <ResultStat label="Indeks profitabilitas" value={`${npvRes.profitabilityIndex}×`} positive={npvRes.profitabilityIndex >= 1} />
              <ResultStat label="Balik modal berbasis diskonto" value={monthLabel(npvRes.discountedPaybackMonths)} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">NPV positif menunjukkan proyek melampaui tingkat diskonto pada asumsi ini. IRR dapat tidak terdefinisi ketika tidak ada arus kas masuk atau investasi awal nol.</p>
          </section>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Perputaran Persediaan</h2>
            <NumberField id="inv-cogs" label="Harga pokok penjualan per tahun (IDR)" value={invCogs} onChange={setInvCogs} step={10000000} />
            <NumberField id="inv-beginning" label="Persediaan awal tahun (IDR)" value={invBeginning} onChange={setInvBeginning} step={10000000} />
            <NumberField id="inv-ending" label="Persediaan akhir tahun (IDR)" value={invEnding} onChange={setInvEnding} step={10000000} />
            <NumberField id="inv-target" label="Target perputaran per tahun" value={invTargetTurns} onChange={setInvTargetTurns} min={0.1} step={0.5} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Persediaan rata-rata disederhanakan dari nilai awal dan akhir tahun. Untuk industri musiman, gunakan rata-rata bulanan yang lebih representatif.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Persediaan rata-rata" value={fmt(invRes.averageInventory)} />
              <ResultStat label="Perputaran per tahun" value={`${invRes.turnoverPerYear}×`} positive={invRes.turnoverPerYear >= invTargetTurns} />
              <ResultStat label="Hari persediaan" value={Number.isFinite(invRes.daysInventoryOutstanding) ? `${invRes.daysInventoryOutstanding} hari` : '—'} />
              <ResultStat label="Persediaan rata-rata target" value={fmt(invRes.targetAverageInventory)} />
            </div>
            <ResultStat label="Kelebihan persediaan dari target" value={fmt(invRes.excessInventory)} positive={invRes.excessInventory === 0} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Perputaran tinggi biasanya menandakan stok lebih cepat terjual, tetapi terlalu rendah dapat menimbulkan kekurangan stok dan kehilangan penjualan.</p>
          </section>
        </div>
      )}

      {tab === 'cash_cycle' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Siklus Kas Kerja</h2>
            <NumberField id="ccc-revenue" label="Pendapatan kredit per tahun (IDR)" value={cccRevenue} onChange={setCccRevenue} step={10000000} />
            <NumberField id="ccc-cogs" label="Harga pokok penjualan per tahun (IDR)" value={cccCogs} onChange={setCccCogs} step={10000000} />
            <NumberField id="ccc-receivables" label="Piutang usaha rata-rata (IDR)" value={cccReceivables} onChange={setCccReceivables} step={10000000} />
            <NumberField id="ccc-inventory" label="Persediaan rata-rata (IDR)" value={cccInventory} onChange={setCccInventory} step={10000000} />
            <NumberField id="ccc-payables" label="Utang usaha rata-rata (IDR)" value={cccPayables} onChange={setCccPayables} step={10000000} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">Gunakan 365 hari dan nilai rata-rata yang konsisten dengan periode tahunan.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ResultStat label="Hari piutang (DSO)" value={`${cccRes.daysSalesOutstanding} hari`} />
              <ResultStat label="Hari persediaan (DIO)" value={`${cccRes.daysInventoryOutstanding} hari`} />
              <ResultStat label="Hari utang (DPO)" value={`${cccRes.daysPayableOutstanding} hari`} />
            </div>
            <ResultStat label="Siklus konversi kas" value={`${cccRes.cashConversionCycleDays} hari`} positive={cccRes.cashConversionCycleDays <= 30} />
            <ResultStat label="Modal kerja tersimpan" value={fmt(cccRes.workingCapital)} />
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">CCC = DSO + DIO − DPO. Nilai negatif berarti penerimaan dari pelanggan dan utang supplier dapat mendanai persediaan, tergantung kebijakan kredit dan bayar.</p>
          </section>
        </div>
      )}

      {tab === 'eoq' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="ios-card space-y-4 p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">Jumlah Pemesanan Ekonomis (EOQ)</h2>
            <NumberField id="eoq-demand" label="Kebutuhan barang per tahun (unit)" value={eoqDemand} onChange={setEoqDemand} step={100} />
            <NumberField id="eoq-ordering" label="Biaya pemesanan per pesanan (IDR)" value={eoqOrderingCost} onChange={setEoqOrderingCost} step={10000} />
            <NumberField id="eoq-holding" label="Biaya simpan per unit per tahun (IDR)" value={eoqHoldingCost} onChange={setEoqHoldingCost} step={1000} />
            <NumberField id="eoq-lead-time" label="Waktu tunggu pemasok (hari)" value={eoqLeadTime} onChange={setEoqLeadTime} step={1} />
            <NumberField id="eoq-safety" label="Stok pengaman (unit)" value={eoqSafetyStock} onChange={setEoqSafetyStock} step={10} />
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">EOQ mengasumsikan permintaan dan waktu tunggu stabil. Biaya pembelian barang tidak dimasukkan karena tidak memengaruhi jumlah pesanan optimal.</p>
          </section>
          <section className="ios-card space-y-5 p-6 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ResultStat label="Jumlah pesanan optimal" value={`${eoqRes.economicOrderQuantity.toLocaleString('id-ID')} unit`} />
              <ResultStat label="Pesanan per tahun" value={`${eoqRes.ordersPerYear} kali`} />
              <ResultStat label="Biaya pemesanan per tahun" value={fmt(eoqRes.annualOrderingCost)} />
              <ResultStat label="Biaya penyimpanan per tahun" value={fmt(eoqRes.annualHoldingCost)} />
              <ResultStat label="Total biaya persediaan" value={fmt(eoqRes.totalAnnualInventoryCost)} />
              <ResultStat label="Titik pemesanan ulang" value={`${eoqRes.reorderPoint.toLocaleString('id-ID')} unit`} />
            </div>
            <p className="rounded-2xl bg-black/[0.025] p-4 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-zinc-300">Pesan ulang ketika stok mencapai titik pemesanan ulang agar permintaan selama waktu tunggu tetap terpenuhi.</p>
          </section>
        </div>
      )}

      </div>
    </div>
  );
}
