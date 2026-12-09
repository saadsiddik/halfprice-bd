import { BadgeCheck, ShieldCheck, Tag } from "lucide-react";

/** Auth pages: white card on dotted paper, with a few floating colourful shapes. */
export function AuthCard({ title, subtitle, children, accent = "#FF5A3C" }: { title: string; subtitle: string; children: React.ReactNode; accent?: string }) {
  return (
    <div className="relative">
      <div className="bg-dots pointer-events-none absolute inset-0 opacity-70" aria-hidden />
      <div className="relative mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-16">
        <span className="absolute -left-2 top-16 hidden rotate-[-12deg] sm:block animate-float" style={{ ["--r" as string]: "-12deg" }} aria-hidden>
          <span className="icon-tile size-14 rounded-2xl shadow-[var(--shadow-soft)]" style={{ ["--c" as string]: "#2F6BFF" }}><ShieldCheck className="size-7" /></span>
        </span>
        <span className="absolute -right-4 top-40 hidden rotate-[10deg] sm:block animate-float [animation-delay:1.5s]" style={{ ["--r" as string]: "10deg" }} aria-hidden>
          <span className="icon-tile size-12 rounded-2xl shadow-[var(--shadow-soft)]" style={{ ["--c" as string]: "#F26A00" }}><Tag className="size-6" /></span>
        </span>
        <div className="card relative p-7 sm:p-9 animate-drop-in">
          <span className="absolute -top-5 left-8 grid size-10 place-items-center rounded-xl text-white shadow-[2px_2px_0_var(--foreground)]" style={{ background: accent }} aria-hidden>
            <BadgeCheck className="size-5" />
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="mt-1 mb-6 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
