import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#F2F2F7] p-6 text-slate-900 dark:bg-black dark:text-white">
          <div className="w-full max-w-md rounded-3xl border border-black/[0.08] bg-white p-7 text-center shadow-xl dark:border-white/[0.12] dark:bg-[#1C1C1E]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/12 text-amber-600 dark:bg-[#FF9F0A]/15 dark:text-[#FF9F0A]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-display text-lg font-bold">
              Terjadi Kendala Tampilan
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Data keuangan Anda tetap tersimpan aman di perangkat. Muat ulang halaman untuk memulihkan tampilan aplikasi.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Muat Ulang Aplikasi</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
