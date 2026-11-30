import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcBreakEven,
  calcBusinessProfit,
  calcBusinessRoi,
  calcCashConversionCycle,
  calcCashRunway,
  calcCustomerEconomics,
  calcDebtPayoff,
  calcEconomicOrderQuantity,
  calcFreelanceRate,
  calcInflation,
  calcInventoryTurnover,
  calcInvestmentReturn,
  calcLifeInsuranceNeeds,
  calcNpvIrr,
  calcPricing,
  calcRentVsBuy,
  calcSavingsGoal,
  calcVehicleCost,
} from './calculators.ts';

function assertClose(actual: number, expected: number, tolerance = 1e-8) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`,
  );
}

test('calcDebtPayoff amortizes a loan and stops at a reduced final payment', () => {
  const result = calcDebtPayoff({ balance: 1200, annualInterestPct: 12, monthlyPayment: 120 });

  assert.equal(result.monthsToPayoff, 11);
  assert.equal(result.schedule.length, 11);
  assert.deepEqual(result.schedule[0], {
    month: 1,
    payment: 120,
    principal: 108,
    interest: 12,
    remainingBalance: 1092,
  });
  assert.ok(result.schedule[10].payment < 120);
  assert.equal(result.schedule[10].remainingBalance, 0);
  assertClose(result.totalPayment, 1270.781856014581);
  assertClose(result.totalInterest, 70.781856014581);
  assertClose(result.totalPayment - result.totalInterest, 1200);
});

test('calcDebtPayoff handles zero interest and an already-paid balance', () => {
  const result = calcDebtPayoff({ balance: 1000, annualInterestPct: 0, monthlyPayment: 300 });

  assert.equal(result.monthsToPayoff, 4);
  assert.equal(result.totalPayment, 1000);
  assert.equal(result.totalInterest, 0);
  assert.deepEqual(
    result.schedule.map(({ payment, principal, interest, remainingBalance }) => ({
      payment,
      principal,
      interest,
      remainingBalance,
    })),
    [
      { payment: 300, principal: 300, interest: 0, remainingBalance: 700 },
      { payment: 300, principal: 300, interest: 0, remainingBalance: 400 },
      { payment: 300, principal: 300, interest: 0, remainingBalance: 100 },
      { payment: 100, principal: 100, interest: 0, remainingBalance: 0 },
    ],
  );
  assert.deepEqual(
    calcDebtPayoff({ balance: 0, annualInterestPct: 12, monthlyPayment: 0 }),
    { monthsToPayoff: 0, totalPayment: 0, totalInterest: 0, schedule: [] },
  );
});

test('calcDebtPayoff reports Infinity when the payment only covers interest', () => {
  const atInterest = calcDebtPayoff({ balance: 1200, annualInterestPct: 12, monthlyPayment: 12 });
  const belowInterest = calcDebtPayoff({ balance: 1200, annualInterestPct: 12, monthlyPayment: 11 });

  for (const result of [atInterest, belowInterest]) {
    assert.equal(result.monthsToPayoff, Infinity);
    assert.equal(result.totalPayment, 0);
    assert.equal(result.totalInterest, 0);
    assert.deepEqual(result.schedule, []);
  }
});

test('calcDebtPayoff caps its schedule at 600 months without hiding the payoff duration', () => {
  const result = calcDebtPayoff({ balance: 1000, annualInterestPct: 0, monthlyPayment: 1 });

  assert.equal(result.monthsToPayoff, 1000);
  assert.equal(result.schedule.length, 600);
  assert.equal(result.schedule[599].month, 600);
  assert.equal(result.schedule[599].remainingBalance, 400);
  assert.equal(result.totalPayment, 1000);
  assert.equal(result.totalInterest, 0);
});

test('calcDebtPayoff safely normalizes negative and non-finite inputs', () => {
  const result = calcDebtPayoff({
    balance: Number.NaN,
    annualInterestPct: -10,
    monthlyPayment: Number.POSITIVE_INFINITY,
  });

  assert.deepEqual(result, {
    monthsToPayoff: 0,
    totalPayment: 0,
    totalInterest: 0,
    schedule: [],
  });
  assert.equal(
    calcDebtPayoff({ balance: 100, annualInterestPct: 0, monthlyPayment: -50 }).monthsToPayoff,
    Infinity,
  );
});

test('calcBreakEven calculates whole-unit break-even, profit, and margin of safety', () => {
  const result = calcBreakEven({
    fixedCosts: 1000,
    variableCostPerUnit: 4,
    pricePerUnit: 10,
    currentUnits: 200,
  });

  assert.deepEqual(result, {
    contributionMarginPerUnit: 6,
    breakEvenUnits: 167,
    breakEvenRevenue: 1670,
    currentProfit: 200,
    marginOfSafetyPct: 16.5,
  });
});

test('calcBreakEven defaults current units to zero', () => {
  const result = calcBreakEven({
    fixedCosts: 1000,
    variableCostPerUnit: 4,
    pricePerUnit: 10,
  });

  assert.equal(result.currentProfit, -1000);
  assert.equal(result.marginOfSafetyPct, 0);
});

test('calcBreakEven handles non-positive margins and selling prices safely', () => {
  const noMargin = calcBreakEven({
    fixedCosts: 1000,
    variableCostPerUnit: 10,
    pricePerUnit: 10,
    currentUnits: 10,
  });
  assert.equal(noMargin.contributionMarginPerUnit, 0);
  assert.equal(noMargin.breakEvenUnits, Infinity);
  assert.equal(noMargin.breakEvenRevenue, Infinity);
  assert.equal(noMargin.currentProfit, -1000);
  assert.equal(noMargin.marginOfSafetyPct, -Infinity);

  for (const pricePerUnit of [0, -5]) {
    const result = calcBreakEven({
      fixedCosts: 100,
      variableCostPerUnit: 20,
      pricePerUnit,
      currentUnits: 10,
    });
    assert.equal(result.contributionMarginPerUnit, -20);
    assert.equal(result.breakEvenUnits, Infinity);
    assert.equal(result.breakEvenRevenue, Infinity);
    assert.equal(result.currentProfit, -300);
  }
});

test('calcBreakEven normalizes invalid monetary inputs', () => {
  const result = calcBreakEven({
    fixedCosts: Number.NaN,
    variableCostPerUnit: Number.POSITIVE_INFINITY,
    pricePerUnit: 10,
    currentUnits: -4,
  });

  assert.deepEqual(result, {
    contributionMarginPerUnit: 10,
    breakEvenUnits: 0,
    breakEvenRevenue: 0,
    currentProfit: 0,
    marginOfSafetyPct: 0,
  });
});

test('calcBusinessProfit calculates margins and taxes only positive operating profit', () => {
  const result = calcBusinessProfit({
    revenue: 100000,
    cogs: 40000,
    operatingExpenses: 30000,
    taxRatePct: 25,
  });

  assert.deepEqual(result, {
    grossProfit: 60000,
    grossMarginPct: 60,
    operatingProfit: 30000,
    netProfit: 22500,
    netMarginPct: 22.5,
  });

  const loss = calcBusinessProfit({
    revenue: 50000,
    cogs: 60000,
    operatingExpenses: 10000,
    taxRatePct: 99,
  });
  assert.deepEqual(loss, {
    grossProfit: -10000,
    grossMarginPct: -20,
    operatingProfit: -20000,
    netProfit: -20000,
    netMarginPct: -40,
  });
});

test('calcBusinessProfit clamps tax rates and handles zero revenue', () => {
  const params = { revenue: 100, cogs: 20, operatingExpenses: 30 };
  assert.equal(calcBusinessProfit({ ...params, taxRatePct: -10 }).netProfit, 50);
  assert.equal(calcBusinessProfit({ ...params, taxRatePct: 150 }).netProfit, 0);
  assert.equal(calcBusinessProfit({ ...params, taxRatePct: Number.NaN }).netProfit, 50);
  assert.deepEqual(
    calcBusinessProfit({ revenue: 0, cogs: 10000, operatingExpenses: 5000, taxRatePct: 25 }),
    {
      grossProfit: -10000,
      grossMarginPct: 0,
      operatingProfit: -15000,
      netProfit: -15000,
      netMarginPct: 0,
    },
  );
});

test('calcInvestmentReturn calculates total return and CAGR', () => {
  const result = calcInvestmentReturn({ initialInvestment: 100, finalValue: 150, years: 3 });

  assert.equal(result.totalReturn, 50);
  assert.equal(result.returnPct, 50);
  assertClose(result.annualizedReturnPct, (Math.pow(1.5, 1 / 3) - 1) * 100);
});

test('calcInvestmentReturn handles losses and complete loss of value', () => {
  const result = calcInvestmentReturn({ initialInvestment: 100, finalValue: 50, years: 2 });

  assert.equal(result.totalReturn, -50);
  assert.equal(result.returnPct, -50);
  assertClose(result.annualizedReturnPct, (Math.sqrt(0.5) - 1) * 100);
  assert.deepEqual(
    calcInvestmentReturn({ initialInvestment: 100, finalValue: 0, years: 2 }),
    { totalReturn: -100, returnPct: -100, annualizedReturnPct: -100 },
  );
});

test('calcInvestmentReturn guards zero investment and non-positive years', () => {
  assert.deepEqual(
    calcInvestmentReturn({ initialInvestment: 0, finalValue: 100, years: 2 }),
    { totalReturn: 100, returnPct: 0, annualizedReturnPct: 0 },
  );

  for (const years of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.deepEqual(
      calcInvestmentReturn({ initialInvestment: 100, finalValue: 125, years }),
      { totalReturn: 25, returnPct: 25, annualizedReturnPct: 0 },
    );
  }
});

test('calcInvestmentReturn safely normalizes negative and non-finite values', () => {
  const result = calcInvestmentReturn({
    initialInvestment: -100,
    finalValue: Number.POSITIVE_INFINITY,
    years: 2,
  });

  assert.deepEqual(result, { totalReturn: 0, returnPct: 0, annualizedReturnPct: 0 });
});

test('calcSavingsGoal projects an inflation-adjusted target and required contribution', () => {
  const result = calcSavingsGoal({ targetAmount: 1200, currentSavings: 0, monthlyContribution: 100, targetYears: 1, annualReturnPct: 0, annualInflationPct: 0 });
  assert.equal(result.futureTarget, 1200);
  assert.equal(result.projectedSavings, 1200);
  assert.equal(result.gap, 0);
  assert.equal(result.requiredMonthlySaving, 100);
  assert.equal(result.monthsToGoal, 12);
  assert.equal(result.progressPct, 100);
});

test('calcSavingsGoal handles unreachable goals and zero rates', () => {
  const result = calcSavingsGoal({ targetAmount: 1000, currentSavings: 100, monthlyContribution: 0, targetYears: 5, annualReturnPct: 0, annualInflationPct: 0 });
  assert.equal(result.monthsToGoal, Infinity);
  assert.equal(result.requiredMonthlySaving, 15);
});

test('calcInflation computes future cost and lost purchasing power', () => {
  const result = calcInflation({ amount: 100, annualInflationPct: 10, years: 2 });
  assert.equal(result.futureCost, 121);
  assert.equal(result.purchasingPower, 83);
  assert.equal(result.lostPurchasingPowerPct, 17.4);
});

test('calcFreelanceRate includes expenses and tax reserve in the hourly rate', () => {
  const result = calcFreelanceRate({ annualIncomeTarget: 100000, annualBusinessExpenses: 20000, billableHoursPerWeek: 20, workingWeeksPerYear: 40, taxReservePct: 10 });
  assert.equal(result.annualBillableHours, 800);
  assert.equal(result.hourlyRate, 167);
  assert.equal(result.monthlyGrossTarget, 11111);
});

test('calcCashRunway reports net burn and infinite runway at non-positive burn', () => {
  const result = calcCashRunway({ availableCash: 120000, monthlyFixedCosts: 50000, monthlyVariableCosts: 10000, monthlyRevenue: 20000 });
  assert.equal(result.netMonthlyBurn, 40000);
  assert.equal(result.runwayMonths, 3);
  assert.equal(result.cashAtYearEnd, -360000);
  const profitable = calcCashRunway({ availableCash: 100, monthlyFixedCosts: 10, monthlyVariableCosts: 0, monthlyRevenue: 20 });
  assert.equal(profitable.netMonthlyBurn, 0);
  assert.equal(profitable.runwayMonths, Infinity);
  assert.equal(profitable.cashAtYearEnd, 220);
});

test('calcBusinessRoi includes cumulative cash profit and payback', () => {
  const result = calcBusinessRoi({ initialInvestment: 100, finalValue: 130, annualCashProfit: 20, years: 2 });
  assert.equal(result.netProfit, 70);
  assert.equal(result.roiPct, 70);
  assert.equal(result.paybackMonths, 60);
});

test('calcPricing derives a feasible minimum selling price', () => {
  const result = calcPricing({ unitCost: 100, desiredMarginPct: 20, taxPct: 10, platformFeePct: 10 });
  assert.equal(result.sellingPrice, 167);
  assert.equal(result.contributionPerUnit, 34);
  assert.equal(calcPricing({ unitCost: 100, desiredMarginPct: 80, taxPct: 20, platformFeePct: 10 }).sellingPrice, Infinity);
});

test('calcCustomerEconomics calculates CAC, LTV, ratio, and payback', () => {
  const result = calcCustomerEconomics({ marketingSpend: 100000, newCustomers: 100, averageOrderValue: 10000, purchaseFrequencyPerYear: 12, grossMarginPct: 50, customerLifetimeMonths: 24 });
  assert.equal(result.cac, 1000);
  assert.equal(result.ltv, 120000);
  assert.equal(result.ltvCacRatio, 120);
  assert.equal(result.paybackMonths, 1);
});

test('calcVehicleCost includes financing, fuel, and recurring ownership costs', () => {
  const result = calcVehicleCost({ purchasePrice: 120000000, downPaymentPct: 20, annualInterestPct: 0, tenureYears: 5, monthlyDistanceKm: 1000, fuelCostPerKm: 10000, annualMaintenance: 1200000, annualInsurance: 2400000, annualTax: 0 });
  assert.equal(result.loanPrincipal, 96000000);
  assert.equal(result.monthlyLoanPayment, 1600000);
  assert.equal(result.monthlyFuelCost, 10000000);
  assert.equal(result.totalMonthlyCost, 11900000);
  assert.equal(result.totalOwnershipCost, 738000000);
});

test('calcLifeInsuranceNeeds applies the DIME method and offsets available coverage', () => {
  const result = calcLifeInsuranceNeeds({ annualIncome: 120000000, incomeReplacementYears: 10, outstandingDebt: 200000000, educationFund: 100000000, finalExpense: 50000000, liquidAssets: 250000000, existingCoverage: 300000000 });
  assert.deepEqual(result, {
    incomeReplacementNeed: 1200000000,
    totalNeed: 1550000000,
    availableOffset: 550000000,
    additionalCoverage: 1000000000,
    coveragePct: 35.5,
  });
});

test('calcLifeInsuranceNeeds handles excess assets and invalid inputs', () => {
  const result = calcLifeInsuranceNeeds({ annualIncome: Number.NaN, incomeReplacementYears: -2, outstandingDebt: Number.POSITIVE_INFINITY, educationFund: 100, finalExpense: 50, liquidAssets: 500, existingCoverage: 100 });
  assert.equal(result.totalNeed, 150);
  assert.equal(result.additionalCoverage, 0);
  assert.equal(result.coveragePct, 100);
});

test('calcRentVsBuy compares cumulative rent with net ownership cost', () => {
  const result = calcRentVsBuy({ monthlyRent: 2000000, purchasePrice: 500000000, downPaymentPct: 20, annualInterestPct: 0, loanTenureYears: 5, holdingYears: 5, annualMaintenancePct: 0, annualPropertyTaxPct: 0, buyingCostPct: 0, sellingCostPct: 0, expectedPropertyGrowthPct: 0, rentGrowthPct: 0, alternativeReturnPct: 0 });
  assert.equal(result.monthlyMortgage, 6666667);
  assert.equal(result.totalRent, 120000000);
  assert.equal(result.netOwnershipCost, 0);
  assert.equal(result.ownershipAdvantage, 120000000);
  assert.equal(result.breakEvenYears, 1);
  assert.equal(result.cheaperOption, 'buy');
});

test('calcRentVsBuy includes selling costs and the opportunity cost of upfront cash', () => {
  const result = calcRentVsBuy({ monthlyRent: 2000000, purchasePrice: 500000000, downPaymentPct: 20, annualInterestPct: 0, loanTenureYears: 5, holdingYears: 5, annualMaintenancePct: 0, annualPropertyTaxPct: 0, buyingCostPct: 0, sellingCostPct: 5, expectedPropertyGrowthPct: 0, rentGrowthPct: 0, alternativeReturnPct: 5 });
  assert.equal(result.netOwnershipCost, 52628156);
  assert.equal(result.ownershipAdvantage, 67371844);
});

test('calcNpvIrr discounts cash flows and solves a conventional IRR', () => {
  const result = calcNpvIrr({ initialInvestment: 100, annualCashFlow: 60, years: 2, discountRatePct: 10, terminalValue: 0 });
  assert.equal(result.npv, 4);
  assert.ok(Math.abs((result.irrPct ?? 0) - 13.06) < 0.02);
  assert.equal(result.profitabilityIndex, 1.04);
  assert.equal(result.discountedPaybackMonths, 23);
});

test('calcNpvIrr handles terminal value and projects with no real IRR', () => {
  const result = calcNpvIrr({ initialInvestment: 100, annualCashFlow: 0, years: 3, discountRatePct: 0, terminalValue: 200 });
  assert.equal(result.npv, 100);
  assert.ok(Math.abs((result.irrPct ?? 0) - 25.99) < 0.02);
  assert.equal(result.profitabilityIndex, 2);
  assert.equal(calcNpvIrr({ initialInvestment: 100, annualCashFlow: 0, years: 3, discountRatePct: 10, terminalValue: 0 }).irrPct, null);
});

test('calcInventoryTurnover computes turnover, stock days, and excess inventory', () => {
  const result = calcInventoryTurnover({ annualCogs: 1200000000, beginningInventory: 200000000, endingInventory: 300000000, targetTurnoverPerYear: 6 });
  assert.deepEqual(result, {
    averageInventory: 250000000,
    turnoverPerYear: 4.8,
    daysInventoryOutstanding: 76,
    targetAverageInventory: 200000000,
    excessInventory: 50000000,
  });
});

test('calcInventoryTurnover handles empty inventory without dividing by zero', () => {
  assert.deepEqual(calcInventoryTurnover({ annualCogs: 0, beginningInventory: 0, endingInventory: 0, targetTurnoverPerYear: 6 }), {
    averageInventory: 0,
    turnoverPerYear: 0,
    daysInventoryOutstanding: 0,
    targetAverageInventory: 0,
    excessInventory: 0,
  });
});

test('calcCashConversionCycle derives collection, inventory, and payable days', () => {
  const result = calcCashConversionCycle({ annualRevenue: 1200000000, annualCogs: 800000000, averageReceivables: 200000000, averageInventory: 160000000, averagePayables: 120000000 });
  assert.deepEqual(result, {
    daysSalesOutstanding: 61,
    daysInventoryOutstanding: 73,
    daysPayableOutstanding: 55,
    cashConversionCycleDays: 79,
    workingCapital: 240000000,
  });
});

test('calcEconomicOrderQuantity balances ordering and holding costs', () => {
  const result = calcEconomicOrderQuantity({ annualDemand: 10000, orderingCostPerOrder: 50000, holdingCostPerUnitPerYear: 10000, leadTimeDays: 10, safetyStock: 50 });
  assert.deepEqual(result, {
    economicOrderQuantity: 317,
    ordersPerYear: 31.5,
    annualOrderingCost: 1577287,
    annualHoldingCost: 1585000,
    totalAnnualInventoryCost: 3162287,
    reorderPoint: 324,
  });
});

test('new calculators normalize invalid inputs and zero-demand edge cases', () => {
  const noDemand = calcEconomicOrderQuantity({ annualDemand: Number.NaN, orderingCostPerOrder: 100, holdingCostPerUnitPerYear: 10, leadTimeDays: -1, safetyStock: Number.POSITIVE_INFINITY });
  assert.equal(noDemand.economicOrderQuantity, 0);
  assert.equal(noDemand.totalAnnualInventoryCost, 0);
  assert.equal(noDemand.reorderPoint, 0);
  assert.deepEqual(calcCashConversionCycle({ annualRevenue: 0, annualCogs: 0, averageReceivables: 0, averageInventory: 0, averagePayables: 0 }), {
    daysSalesOutstanding: 0,
    daysInventoryOutstanding: 0,
    daysPayableOutstanding: 0,
    cashConversionCycleDays: 0,
    workingCapital: 0,
  });
});
