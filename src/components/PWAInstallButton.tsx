import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { useHaptic } from '../hooks/useHaptic';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { trigger } = useHaptic();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  const handleInstallClick = async () => {
    trigger('medium');
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'compact') {
    if (isInstalled) return null;
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label="Pasang Aplikasi Artha"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-black/[0.06] px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-black/[0.1] dark:bg-white/[0.1] dark:text-zinc-100 dark:hover:bg-white/[0.16] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-[#30D158]" />
          <span className="hidden md:inline">{isIOS ? 'Pasang di iPhone' : 'Pasang Aplikasi'}</span>
          <span className="md:hidden">Install</span>
        </button>

        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-black/[0.03] p-4 dark:bg-white/[0.04]">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-600/12 text-emerald-700 dark:bg-[#30D158]/16 dark:text-[#30D158]">
            {isInstalled ? <CheckCircle2 className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {isInstalled
                ? 'Artha Sudah Terpasang di Perangkat Ini'
                : 'Pasang sebagai Aplikasi (HP & Desktop)'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              {isInstalled
                ? 'Berjalan dalam mode aplikasi mandiri dan mendukung akses offline.'
                : 'Dapat dipasang di layar utama Android, iPhone/iPad, Windows, atau macOS tanpa Play Store/App Store.'}
            </p>
          </div>
        </div>

        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>
              {isInstallable
                ? 'Pasang Sekarang'
                : isIOS
                  ? 'Cara Pasang di iPhone'
                  : 'Panduan Instalasi'}
            </span>
          </button>
        )}
      </div>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-sm sm:items-center"
    >
      <div className="ios-modal-surface w-full max-w-md rounded-[24px] border border-black/[0.08] p-6 shadow-2xl dark:border-white/[0.12]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="pwa-guide-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
              {isIOS ? 'Pasang Artha di iPhone / iPad' : 'Pasang Artha ke Perangkat'}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Buka sebagai aplikasi penuh layar tanpa bilah browser dan tetap aktif saat offline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan instalasi"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs text-slate-700 dark:text-zinc-300">
          <div className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
            <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Share className="h-3.5 w-3.5 text-emerald-600 dark:text-[#30D158]" />
              iPhone / iPad (Safari)
            </p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4">
              <li>Buka link aplikasi ini langsung di browser Safari.</li>
              <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah layar.</li>
              <li>Pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong> lalu ketuk Tambah.</li>
            </ol>
          </div>

          {!isIOS && (
            <div className="rounded-2xl bg-black/[0.03] p-3.5 dark:bg-white/[0.05]">
              <p className="font-semibold text-slate-900 dark:text-white">
                Android & Laptop / PC (Chrome / Edge)
              </p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                <li>Buka tautan aplikasi di tab penuh (bukan di dalam pratinjau bingkai).</li>
                <li>Ketuk menu <strong>⋮</strong> (titik tiga) atau ikon pasang di bilah alamat.</li>
                <li>Pilih <strong>Instal Aplikasi / Tambahkan ke Layar Utama</strong>.</li>
              </ol>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-full bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] transition-colors"
        >
          Mengerti
        </button>
      </div>
    </div>
  );
}
