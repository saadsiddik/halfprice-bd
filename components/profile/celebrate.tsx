"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/utils";

/** "+10%" pill + small confetti burst whenever the Profile Score goes up. */
export function useCelebrate(state: { scoreBefore?: number; scoreAfter?: number; ts?: number }) {
  const [gain, setGain] = useState<number | null>(null);
  const seen = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state.ts || state.ts === seen.current) return;
    seen.current = state.ts;
    const diff = (state.scoreAfter ?? 0) - (state.scoreBefore ?? 0);
    if (diff <= 0) return;
    const show = setTimeout(() => setGain(diff), 0);
    const hide = setTimeout(() => setGain(null), 2600);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      import("canvas-confetti").then(({ default: confetti }) =>
        confetti({ particleCount: 70, spread: 70, startVelocity: 35, origin: { y: 0.75 }, colors: ["#FF5A3C", "#FFC83D", "#2F6BFF", "#12A150", "#E0337E"], scalar: 0.9 }),
      );
    }
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [state.ts, state.scoreAfter, state.scoreBefore]);

  return gain;
}

export function ScoreGainToast({ gain }: { gain: number | null }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  return (
    <AnimatePresence>
      {gain !== null && (
        <motion.div
          initial={{ y: 40, opacity: 0, scale: 0.8 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 20, opacity: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
          className="fixed inset-x-0 bottom-24 z-[60] mx-auto w-fit rounded-full bg-foreground px-5 py-3 font-display text-lg font-bold text-white shadow-[0_4px_0_#000] md:bottom-10"
          role="status"
        >
          <span className="text-sun">+{formatNumber(gain, locale)}%</span> {t("scoreUp")}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
