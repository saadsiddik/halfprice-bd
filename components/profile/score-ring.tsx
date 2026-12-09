"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";
import { ScoreRingSvg } from "./score-ring-svg";
import { cn } from "@/lib/utils";

const ScoreRing3D = dynamic(() => import("./score-ring-3d"), { ssr: false });

/** true when the device should get the WebGL ring (not reduced-motion, has WebGL, ≥4 GB RAM). */
let cached: boolean | undefined;
function canUse3D() {
  if (cached === undefined) cached = detect3D();
  return cached;
}
function detect3D() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (mem !== undefined && mem < 4) return false;
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
const subscribe = () => () => {};

/** If WebGL fails at runtime (lost context, driver bug), show the flat ring instead of crashing the page. */
class RingBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Profile Score ring: 3D after first paint, flat SVG poster on the server and on weak devices. */
export function ScoreRing({ score, color, label, size = 200, className }: { score: number; color: string; label: string; size?: number; className?: string }) {
  const use3D = useSyncExternalStore(subscribe, canUse3D, () => false);
  return (
    <div className={cn("relative grid place-items-center", className)} style={{ width: size, height: size }}>
      {use3D ? (
        <RingBoundary fallback={<ScoreRingSvg score={score} color={color} size={size * 0.86} />}>
          <div className="absolute inset-[-14%]"><ScoreRing3D score={score} color={color} /></div>
        </RingBoundary>
      ) : (
        <ScoreRingSvg score={score} color={color} size={size * 0.86} />
      )}
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-4xl font-extrabold leading-none tracking-tight">{label}</p>
        </div>
      </div>
    </div>
  );
}
