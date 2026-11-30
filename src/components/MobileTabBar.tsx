import {
  ArrowLeftRight,
  LayoutDashboard,
  Menu,
  PieChart,
  Wallet,
} from 'lucide-react';
import type { AppNavTab } from '../types/finance';
import { useHaptic } from '../hooks/useHaptic';

interface MobileTabBarProps {
  activeTab: AppNavTab;
  onSelectTab: (tab: AppNavTab) => void;
  onOpenMoreMenu: () => void;
}

const PRIMARY_MOBILE_TABS: Array<{
  id: AppNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Anggaran', icon: PieChart },
  { id: 'accounts', label: 'Dompet', icon: Wallet },
];

export function MobileTabBar({
  activeTab,
  onSelectTab,
  onOpenMoreMenu,
}: MobileTabBarProps) {
  const { trigger } = useHaptic();
  const isSecondaryActive =
    activeTab !== 'overview' &&
    activeTab !== 'transactions' &&
    activeTab !== 'budgets' &&
    activeTab !== 'accounts';

  return (
    <nav
      aria-label="Navigasi Cepat Bawah"
      className="sticky bottom-0 z-30 mt-auto border-t border-black/[0.08] bg-white/88 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl dark:border-white/[0.11] dark:bg-[#121318]/90 lg:hidden"
    >
      <div className="mx-auto grid h-[60px] max-w-md grid-cols-5 items-center px-1">
        {PRIMARY_MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                trigger('selection');
                onSelectTab(item.id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
                active
                  ? 'text-emerald-600 dark:text-[#30D158]'
                  : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-[19px] w-[19px] shrink-0" />
              <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            trigger('light');
            onOpenMoreMenu();
          }}
          aria-label="Buka semua menu lainnya"
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
            isSecondaryActive
              ? 'text-emerald-600 dark:text-[#30D158]'
              : 'text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-white'
          }`}
        >
          <Menu className="h-[19px] w-[19px] shrink-0" />
          <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
            Menu
          </span>
        </button>
      </div>
    </nav>
  );
}
