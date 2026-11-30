import React from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Compass,
  Lightbulb,
  X,
} from 'lucide-react';
import type { AppNavTab } from '../types/finance';
import {
  computeTourPopoverLayout,
  TOUR_STEPS,
  type RectBox,
} from '../utils/onboarding';
import { useHaptic } from '../hooks/useHaptic';

interface GuidedTourOverlayProps {
  isOpen: boolean;
  onNavigateTab: (tab: AppNavTab) => void;
  onFinish: () => void;
}

export function GuidedTourOverlay({
  isOpen,
  onNavigateTab,
  onFinish,
}: GuidedTourOverlayProps) {
  const { trigger } = useHaptic();
  const maskId = React.useId();
  const [stepIdx, setStepIdx] = React.useState(0);
  const [targetRect, setTargetRect] = React.useState<RectBox | null>(null);
  const [viewport, setViewport] = React.useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  // Reset to step 0 when opened
  React.useEffect(() => {
    if (isOpen) {
      setStepIdx(0);
    }
  }, [isOpen]);

  // Navigate app to the step's view automatically so the user sees the real feature
  React.useEffect(() => {
    if (!isOpen) return;
    onNavigateTab(currentStep.tab);
  }, [isOpen, currentStep.tab, onNavigateTab]);

  // Measure target element rect cleanly after tab transition
  const measureTarget = React.useCallback(() => {
    if (!isOpen) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const el = document.querySelector(currentStep.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setTargetRect(null);
      return;
    }

    const pad = 8;
    const clampedTop = Math.max(4, r.top - pad);
    const clampedLeft = Math.max(4, r.left - pad);
    const clampedWidth = Math.min(vw - clampedLeft - 4, r.width + pad * 2);
    const clampedHeight = Math.min(vh - clampedTop - 4, r.height + pad * 2);

    setTargetRect({
      top: clampedTop,
      left: clampedLeft,
      width: Math.max(40, clampedWidth),
      height: Math.max(32, clampedHeight),
    });
  }, [isOpen, currentStep.selector]);

  React.useEffect(() => {
    if (!isOpen) return;
    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(currentStep.selector) as HTMLElement | null;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top < 72 || rect.bottom > window.innerHeight - 80) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      measureTarget();
    }, 120);

    const settleTimer = window.setTimeout(measureTarget, 360);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, stepIdx, currentStep.selector, measureTarget]);

  // Keyboard navigation
  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        trigger('light');
        onFinish();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIdx < TOUR_STEPS.length - 1) {
          trigger('selection');
          setStepIdx((i) => i + 1);
        } else {
          trigger('success');
          onFinish();
        }
      } else if (e.key === 'ArrowLeft' && stepIdx > 0) {
        e.preventDefault();
        trigger('light');
        setStepIdx((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIdx, onFinish, trigger]);

  if (!isOpen) return null;

  const layout = computeTourPopoverLayout(targetRect, viewport);
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Animated pointer indicator pointing toward the spotlighted control
  const pointerPos = targetRect
    ? {
        x: Math.max(24, Math.min(viewport.width - 48, targetRect.left + targetRect.width / 2 - 14)),
        y:
          layout.placement === 'top'
            ? Math.max(12, targetRect.top - 34)
            : Math.min(viewport.height - 44, targetRect.top + targetRect.height + 6),
        pointUp: layout.placement !== 'top',
      }
    : null;

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panduan Penggunaan Interaktif Artha"
        className="fixed inset-0 z-50 pointer-events-auto"
      >
        {/* SVG Spotlight Backdrop Mask */}
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 h-full w-full"
          width={viewport.width}
          height={viewport.height}
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width={viewport.width} height={viewport.height} fill="white" />
              {targetRect && (
                <motion.rect
                  initial={false}
                  animate={{
                    x: targetRect.left,
                    y: targetRect.top,
                    width: targetRect.width,
                    height: targetRect.height,
                  }}
                  transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                  rx={16}
                  ry={16}
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width={viewport.width}
            height={viewport.height}
            fill="rgba(5, 8, 16, 0.62)"
            mask={`url(#${maskId})`}
          />
        </svg>

        {/* Animated Emerald Spotlight Ring around Target */}
        {targetRect && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed rounded-2xl ring-2 ring-emerald-400 shadow-[0_0_0_4px_rgba(16,185,129,0.22)] dark:ring-[#30D158]"
          />
        )}

        {/* Animated Bouncing Directional Pointer */}
        {pointerPos && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              left: pointerPos.x,
              top: pointerPos.y,
            }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed z-50"
          >
            <div className="tour-pointer-bob flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg dark:bg-[#30D158] dark:text-black">
              {pointerPos.pointUp ? (
                <ArrowUp className="h-4 w-4" />
              ) : (
                <ArrowDown className="h-4 w-4" />
              )}
            </div>
          </motion.div>
        )}

        {/* Floating / Docked Interactive Walkthrough Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{
            opacity: 1,
            scale: 1,
            left: layout.left,
            width: layout.width,
          }}
          style={{
            top: layout.top !== undefined ? layout.top : 'auto',
            bottom:
              layout.bottom !== undefined
                ? `calc(${layout.bottom}px + env(safe-area-inset-bottom))`
                : 'auto',
          }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="ios-modal-surface fixed z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-[22px] border border-white/40 shadow-[0_24px_60px_rgba(0,0,0,0.34)] dark:border-white/[0.14]"
        >
          {/* Animated Top Progress Bar */}
          <div className="h-1 w-full bg-black/[0.06] dark:bg-white/[0.08]">
            <motion.div
              className="h-full bg-emerald-600 dark:bg-[#30D158]"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>

          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-[#30D158]">
                <Compass className="h-4 w-4 shrink-0" />
                <span>{currentStep.badge}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  trigger('light');
                  onFinish();
                }}
                aria-label="Tutup panduan penggunaan"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05] text-slate-500 transition-colors hover:bg-black/[0.1] hover:text-slate-900 dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentStep.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="mt-2.5 space-y-2.5"
              >
                <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                  {currentStep.title}
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  {currentStep.description}
                </p>
                <div className="flex items-start gap-2 rounded-xl bg-emerald-500/8 px-3 py-2 text-[11.5px] leading-snug text-emerald-800 dark:bg-[#30D158]/12 dark:text-emerald-200">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-[#30D158]" />
                  <span>{currentStep.tip}</span>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Step Controls */}
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3.5 dark:border-white/[0.08]">
              <span className="font-mono-num text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                {stepIdx + 1} / {TOUR_STEPS.length}
              </span>

              <div className="flex items-center gap-2">
                {stepIdx === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      trigger('light');
                      onFinish();
                    }}
                    className="min-h-[38px] rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-black/[0.05] hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                  >
                    Lewati
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      trigger('light');
                      setStepIdx((i) => Math.max(0, i - 1));
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-black/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-black/[0.09] dark:bg-white/[0.08] dark:text-zinc-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (isLast) {
                      trigger('success');
                      onFinish();
                    } else {
                      trigger('selection');
                      setStepIdx((i) => i + 1);
                    }
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-[#30D158] dark:text-black dark:hover:bg-[#28bd4c] whitespace-nowrap"
                >
                  {isLast ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Selesai & Mulai</span>
                    </>
                  ) : (
                    <>
                      <span>Berikutnya</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
}
