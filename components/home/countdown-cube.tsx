"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { toBnDigits } from "@/lib/utils";

// one shared 1-second clock for every countdown on the page
let listeners: (() => void)[] = [];
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(cb: () => void) {
  listeners.push(cb);
  timer ??= setInterval(() => listeners.forEach((l) => l()), 1000);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
    if (!listeners.length && timer) { clearInterval(timer); timer = undefined; }
  };
}
const now = () => Math.floor(Date.now() / 1000);

/** Each unit is a little 3D cube that rolls forward when its number changes (CSS only; still with reduced motion). */
export function CountdownCube({ endsAt, locale }: { endsAt: string; locale: string }) {
  const t = useTranslations("homeX");
  const sec = useSyncExternalStore(subscribe, now, () => 0);
  const left = sec ? Math.max(0, Math.floor(new Date(endsAt).getTime() / 1000) - sec) : null;
  const parts = left == null ? null : [Math.floor(left / 86400), Math.floor((left % 86400) / 3600), Math.floor((left % 3600) / 60), left % 60];
  const units = ["d", "h", "m", "s"] as const;
  const fmt = (v: number) => { const s = String(v).padStart(2, "0"); return locale === "bn" ? toBnDigits(s) : s; };
  return (
    <div className="flex items-center gap-2" role="timer" aria-label={t("endsIn")} data-testid="flash-countdown">
      {units.map((u, i) => (parts && i === 0 && parts[0] === 0 ? null : (
        <div key={u} className="flex flex-col items-center gap-1">
          <div className="cube-wrap">
            <span key={parts ? parts[i] : "x"} className="cube-face font-display text-xl font-black tabular-nums sm:text-2xl">{parts ? fmt(parts[i]) : "--"}</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">{t(`u_${u}`)}</span>
        </div>
      )))}
    </div>
  );
}
