import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOnboardedFinanceState,
  computeTourPopoverLayout,
  getUserInitials,
  TOUR_STEPS,
  validateOnboardingProfile,
  type OnboardingProfileInput,
} from './onboarding';

const SAMPLE_INPUT: OnboardingProfileInput = {
  userName: 'Raka Pratama',
  userTitle: 'Product Engineer',
  userEmail: 'raka@artha.id',
  userBio: 'Dana darurat 12 bulan & bebas cicilan konsumtif',
  userAvatar: '',
  userAvatarColor: '#0284C7',
  currency: 'IDR',
  payCycle: { frequency: 'monthly', dayOfMonth: 25, intervalDays: 1, anchorDate: '2026-01-01' },
  monthlyIncomeTarget: 15000000,
  savingsTargetPct: 30,
  emergencyFundMonths: 12,
  theme: 'ambient-dark',
  displayStyle: 'iphone',
  ambientPalette: 'ocean',
  initialBankBalance: 12500000,
  initialCashBalance: 750000,
  startTourAfter: true,
};

test('getUserInitials extracts up to two uppercase initials cleanly', () => {
  assert.equal(getUserInitials('Raka Pratama'), 'RP');
  assert.equal(getUserInitials('Nadia'), 'N');
  assert.equal(getUserInitials('   '), 'A');
});

test('validateOnboardingProfile rejects short names and negative income target', () => {
  assert.ok(validateOnboardingProfile({ userName: ' ', monthlyIncomeTarget: 0 }) !== null);
  assert.ok(validateOnboardingProfile({ userName: 'A', monthlyIncomeTarget: 0 }) !== null);
  assert.ok(validateOnboardingProfile({ userName: 'Raka', monthlyIncomeTarget: -100 }) !== null);
  assert.equal(validateOnboardingProfile({ userName: 'Raka Pratama', monthlyIncomeTarget: 10000000 }), null);
});

test('buildOnboardedFinanceState creates empty personal ledger with initial balances and triggers tour', () => {
  const result = buildOnboardedFinanceState(SAMPLE_INPUT, 'empty');
  assert.equal(result.settings.userName, 'Raka Pratama');
  assert.equal(result.settings.userTitle, 'Product Engineer');
  assert.equal(result.settings.cycleStartDay, 25);
  assert.equal(result.settings.theme, 'ambient-dark');
  assert.equal(result.settings.ambientPalette, 'ocean');
  assert.equal(result.settings.isSampleData, false);
  assert.equal(result.settings.hasCompletedOnboarding, true);
  assert.equal(result.settings.hasCompletedTour, false);
  assert.equal(result.transactions.length, 0);
  const bankAcc = result.accounts.find((a) => a.id === 'acc_utama');
  const cashAcc = result.accounts.find((a) => a.id === 'acc_tunai');
  assert.equal(bankAcc?.balance, 12500000);
  assert.equal(cashAcc?.balance, 750000);
});

test('buildOnboardedFinanceState preserves demo transactions when demo mode is selected', () => {
  const result = buildOnboardedFinanceState({ ...SAMPLE_INPUT, startTourAfter: false }, 'demo');
  assert.equal(result.settings.userName, 'Raka Pratama');
  assert.equal(result.settings.isSampleData, true);
  assert.equal(result.settings.hasCompletedOnboarding, true);
  assert.equal(result.settings.hasCompletedTour, true);
  assert.ok(result.transactions.length > 10);
});

test('computeTourPopoverLayout clamps within desktop and mobile viewports without clipping', () => {
  const desktopLayout = computeTourPopoverLayout(
    { top: 10, left: 1200, width: 180, height: 40 },
    { width: 1440, height: 900 }
  );
  assert.equal(desktopLayout.mode, 'floating');
  assert.ok(desktopLayout.left + desktopLayout.width <= 1420);
  assert.ok((desktopLayout.top ?? 0) >= 68);

  const mobileLayoutBottomTarget = computeTourPopoverLayout(
    { top: 760, left: 20, width: 350, height: 50 },
    { width: 390, height: 844 }
  );
  assert.equal(mobileLayoutBottomTarget.mode, 'docked-bottom');
  assert.equal(mobileLayoutBottomTarget.placement, 'top');
  assert.ok((mobileLayoutBottomTarget.top ?? 0) >= 60);

  const mobileLayoutTopTarget = computeTourPopoverLayout(
    { top: 12, left: 260, width: 110, height: 42 },
    { width: 390, height: 844 }
  );
  assert.equal(mobileLayoutTopTarget.mode, 'docked-bottom');
  assert.equal(mobileLayoutTopTarget.placement, 'bottom');
  assert.equal(mobileLayoutTopTarget.bottom, 12);
});

test('TOUR_STEPS covers core tabs cleanly with unique ids', () => {
  const ids = new Set(TOUR_STEPS.map((s) => s.id));
  assert.equal(ids.size, TOUR_STEPS.length);
  assert.ok(TOUR_STEPS.length >= 6);
});
