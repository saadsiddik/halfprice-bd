"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useCan3D, WebGLBoundary } from "@/lib/webgl";
import { cn, formatNumber } from "@/lib/utils";
import { layoutOrbs, VIEW } from "./orb-layout";

const TierOrbs3D = dynamic(() => import("./tier-orbs-3d"), { ssr: false });

/**
 * Hero discount orbs. Everyone first gets a CSS "poster" (matte spheres, real links).
 * Capable devices then lazy-load the WebGL scene (parallax, hover, click-to-zoom);
 * the poster links stay in the page for keyboard and screen-reader users.
 */
export function TierOrbs({ tiers, labels }: { tiers: { percent: number; color: string }[]; labels: Record<number, string> }) {
  const locale = useLocale();
  const use3D = useCan3D();
  const [ready, setReady] = useState(false);
  const [idle, setIdle] = useState(false); // wait until the page has loaded before starting WebGL
  const [visible, setVisible] = useState(true); // stop rendering while scrolled away
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!use3D) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const start = () => (w.requestIdleCallback ? w.requestIdleCallback(() => setIdle(true), { timeout: 2500 }) : setTimeout(() => setIdle(true), 1200));
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    if (box.current) io.observe(box.current);
    return () => { window.removeEventListener("load", start); io.disconnect(); };
  }, [use3D]);
  const onReady = useCallback(() => setReady(true), []);
  const orbs = layoutOrbs(tiers);
  const show3D = use3D && ready;

  return (
    <div ref={box} className="relative mx-auto aspect-square w-full max-w-[480px]" data-testid="tier-orbs" data-mode={show3D ? "3d" : "poster"}>
      <div className="absolute inset-[12%] rounded-full bg-sun/25" aria-hidden />
      {use3D && idle && (
        <WebGLBoundary fallback={null}>
          <div className={cn("absolute inset-0 transition-opacity duration-500", show3D ? "opacity-100" : "opacity-0")}>
            <TierOrbs3D orbs={orbs} locale={locale} onReady={onReady} active={visible} />
          </div>
        </WebGLBoundary>
      )}
      <nav aria-label="Discount levels" className={cn("absolute inset-0 transition-opacity duration-500", show3D && "pointer-events-none opacity-0")}>
        {orbs.map((o, i) => {
          const size = (o.r / VIEW) * 100;
          return (
            <Link
              key={o.percent}
              href={`/deals/${o.percent}`}
              aria-label={labels[o.percent]}
              className="orb-poster absolute grid place-items-center rounded-full text-white focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-foreground"
              style={{
                ["--c" as string]: o.color,
                width: `${size}%`, height: `${size}%`,
                left: `${50 + (o.x / VIEW) * 50 - size / 2}%`, top: `${50 - (o.y / VIEW) * 50 - size / 2}%`,
                animationDelay: `${i * 0.7}s`,
              }}
            >
              <span className="font-display font-black leading-none tracking-tight" style={{ fontSize: `${o.r * 2.6}rem` }}>
                {formatNumber(o.percent, locale)}<span className="text-[0.45em] align-top">%</span>
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
