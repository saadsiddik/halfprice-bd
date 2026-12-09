"use client";

import dynamic from "next/dynamic";
import { WebGLBoundary as RingBoundary, useCan3D } from "@/lib/webgl";
import { ScoreRingSvg } from "./score-ring-svg";
import { cn } from "@/lib/utils";

const ScoreRing3D = dynamic(() => import("./score-ring-3d"), { ssr: false });

export function ScoreRing({ score, color, label, size = 200, className }: { score: number; color: string; label: string; size?: number; className?: string }) {
  const use3D = useCan3D();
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
