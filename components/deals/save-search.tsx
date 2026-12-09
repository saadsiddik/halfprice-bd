"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BellPlus, BellRing, Loader2 } from "lucide-react";
import { saveSearchAction, updateSavedSearchAction } from "@/app/actions/saved-search";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const pill = "inline-flex items-center gap-2 rounded-full border-2 px-4 py-2 text-sm font-semibold transition";

/** "Alert me about new deals like these": saves the current filters as a saved search. */
export function SaveSearchButton({ query, loggedIn, loginHref }: { query: string; loggedIn: boolean; loginHref: string }) {
  const t = useTranslations("saved");
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  if (!query) return null;
  if (!loggedIn) return <Link href={loginHref} className={cn(pill, "border-border hover:border-brand")} data-testid="save-search"><BellPlus className="size-4 text-brand" /> {t("save")}</Link>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending || saved} data-testid="save-search"
        className={cn(pill, saved ? "border-leaf bg-leaf/10 text-leaf" : "border-border hover:border-brand")}
        onClick={() => start(async () => {
          const r = await saveSearchAction(query);
          if (r.ok) { setSaved(true); setErr(undefined); } else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
        })}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : saved ? <BellRing className="size-4" /> : <BellPlus className="size-4 text-brand" />}
        {saved ? t("savedOn") : t("save")}
      </button>
      {saved && <Link href="/dashboard/saved-searches" className="text-sm font-semibold text-sky underline">{t("manage")}</Link>}
      {err && <span className="text-sm text-danger" role="alert">{err}</span>}
    </span>
  );
}

export function SavedSearchControls({ id, notify }: { id: string; notify: boolean }) {
  const t = useTranslations("saved");
  const [on, setOn] = useState(notify);
  const [gone, setGone] = useState(false);
  const [pending, start] = useTransition();
  if (gone) return null;
  return (
    <div className="flex items-center gap-3">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={on} disabled={pending} className="size-4 accent-[var(--brand)]" data-testid="ss-notify"
          onChange={(e) => { const v = e.target.checked; setOn(v); start(async () => { await updateSavedSearchAction(id, { notify: v }); }); }} />
        {t("alerts")}
      </label>
      <button type="button" disabled={pending} className="text-sm font-semibold text-danger hover:underline" data-testid="ss-delete"
        onClick={() => start(async () => { const r = await updateSavedSearchAction(id, { remove: true }); if (r.ok) setGone(true); })}>{t("delete")}</button>
    </div>
  );
}
