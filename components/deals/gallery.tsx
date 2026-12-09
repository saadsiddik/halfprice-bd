"use client";

import { ViewTransition, useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Listing gallery: swipeable main photo (native scroll-snap), thumbnails, and a
 * lightbox with tap-to-zoom + pan. The first photo shares its view-transition
 * name with the deal card, so it morphs from the grid into this page.
 */
export function Gallery({ images, title, slug, badge }: { images: string[]; title: string; slug: string; badge: React.ReactNode }) {
  const t = useTranslations("listing");
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const n = (i + images.length) % images.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  }, [images.length]);

  function onScroll() {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  return (
    <div className="space-y-3">
      <div className="card group relative overflow-hidden p-0">
        <div ref={track} onScroll={onScroll} className="flex aspect-square snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="gallery">
          {images.map((src, i) => {
            const img = (
              <button type="button" onClick={() => setLightbox(i)} className="relative block aspect-square w-full shrink-0 snap-center cursor-zoom-in" aria-label={t("zoomPhoto", { n: i + 1 })}>
                <Image src={`/api/files/${src}`} alt={i === 0 ? title : ""} fill preload={i === 0} fetchPriority={i === 0 ? "high" : "auto"} sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" />
              </button>
            );
            return i === 0
              ? <ViewTransition key={src} name={`deal-${slug}`} share="morph" default="none">{img}</ViewTransition>
              : <div key={src} className="w-full shrink-0 snap-center">{img}</div>;
          })}
        </div>
        <span className="pointer-events-none absolute left-4 top-4">{badge}</span>
        <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-full bg-surface/90 px-3 py-1 text-xs font-semibold shadow-sm">
          <ZoomIn className="size-3.5" /> {index + 1} / {images.length}
        </span>
        {images.length > 1 && (
          <>
            <Arrow side="left" onClick={() => goTo(index - 1)} label={t("prevPhoto")} className="opacity-0 group-hover:opacity-100 max-md:hidden" />
            <Arrow side="right" onClick={() => goTo(index + 1)} label={t("nextPhoto")} className="opacity-0 group-hover:opacity-100 max-md:hidden" />
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
          {images.map((src, i) => (
            <button key={src} type="button" onClick={() => goTo(i)} aria-label={t("showPhoto", { n: i + 1 })} aria-current={i === index}
              className={cn("relative aspect-square overflow-hidden rounded-2xl border-2 bg-background transition", i === index ? "border-foreground" : "border-transparent opacity-70 hover:opacity-100")}>
              <Image src={`/api/files/${src}`} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      {lightbox !== null && <Lightbox images={images} start={lightbox} title={title} onClose={(i) => { setLightbox(null); goTo(i); }} />}
    </div>
  );
}

function Arrow({ side, onClick, label, className }: { side: "left" | "right"; onClick: () => void; label: string; className?: string }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button type="button" onClick={onClick} aria-label={label}
      className={cn("absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-border bg-surface/95 shadow-sm transition hover:scale-105", side === "left" ? "left-3" : "right-3", className)}>
      <Icon className="size-5" />
    </button>
  );
}

function Lightbox({ images, start, title, onClose }: { images: string[]; start: number; title: string; onClose: (i: number) => void }) {
  const t = useTranslations("listing");
  const [i, setI] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const down = useRef<{ x: number; moved: boolean } | null>(null);
  const step = useCallback((d: number) => { setZoom(null); setI((v) => (v + d + images.length) % images.length); }, [images.length]);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    document.documentElement.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(i);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.documentElement.style.overflow = ""; prev?.focus?.(); };
  }, [i, onClose, step]);

  const pos = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-surface/[0.97] animate-[fade-in_.2s_ease]" role="dialog" aria-modal="true" aria-label={title} data-testid="lightbox">
      <div className="flex items-center justify-between p-4">
        <span className="text-sm font-semibold">{i + 1} / {images.length}</span>
        <button type="button" autoFocus onClick={() => onClose(i)} aria-label={t("closePhoto")} className="grid size-11 place-items-center rounded-full bg-foreground/5 hover:bg-foreground/10"><X className="size-5" /></button>
      </div>
      <div
        className={cn("relative mx-auto w-full max-w-5xl flex-1 touch-none overflow-hidden", zoom ? "cursor-zoom-out" : "cursor-zoom-in")}
        onPointerDown={(e) => { down.current = { x: e.clientX, moved: false }; }}
        onPointerMove={(e) => {
          if (down.current && Math.abs(e.clientX - down.current.x) > 8) down.current.moved = true;
          if (zoom && e.pointerType === "mouse") setZoom(pos(e));
          else if (zoom && down.current) setZoom(pos(e));
        }}
        onPointerUp={(e) => {
          const d = down.current;
          down.current = null;
          if (!d) return;
          if (!zoom && d.moved && Math.abs(e.clientX - d.x) > 50 && images.length > 1) return step(e.clientX < d.x ? 1 : -1);
          if (!d.moved) setZoom(zoom ? null : pos(e));
        }}
      >
        <Image
          key={images[i]} src={`/api/files/${images[i]}`} alt={title} fill sizes="100vw" unoptimized draggable={false}
          className="select-none object-contain transition-transform duration-200"
          style={zoom ? { transform: "scale(2.2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
      </div>
      {images.length > 1 && (
        <div className="flex justify-center gap-3 p-4">
          <button type="button" onClick={() => step(-1)} aria-label={t("prevPhoto")} className="grid size-12 place-items-center rounded-full border border-border bg-surface shadow-sm"><ChevronLeft className="size-5" /></button>
          <button type="button" onClick={() => step(1)} aria-label={t("nextPhoto")} className="grid size-12 place-items-center rounded-full border border-border bg-surface shadow-sm"><ChevronRight className="size-5" /></button>
        </div>
      )}
    </div>
  );
}
