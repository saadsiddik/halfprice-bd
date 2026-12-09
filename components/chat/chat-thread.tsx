"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, CheckCheck, ImagePlus, Loader2, Lock, SendHorizonal, X } from "lucide-react";
import { sendMessageAction, uploadChatImageAction } from "@/app/actions/chat";
import type { ChatMessage } from "@/lib/chat";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const POLL_MS = 4000;

export function ChatThread({ conversationId, initial, locale, revealed, disabled }: { conversationId: string; initial: ChatMessage[]; locale: string; revealed: boolean; disabled?: boolean }) {
  const t = useTranslations("chat");
  const [msgs, setMsgs] = useState(initial);
  const [text, setText] = useState("");
  const [img, setImg] = useState<{ key: string; sig: string; preview: string }>();
  const [err, setErr] = useState<string>();
  const [sending, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = useRef(initial.at(-1)?.id);
  const fileRef = useRef<HTMLInputElement>(null);

  // poll for new messages while the tab is visible
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/chat/${conversationId}${lastId.current ? `?after=${lastId.current}` : ""}`, { cache: "no-store" });
        if (!r.ok || stop) return;
        const { messages } = (await r.json()) as { messages: ChatMessage[] };
        if (messages.length) {
          setMsgs((m) => { const seen = new Set(m.map((x) => x.id)); return [...m, ...messages.filter((x) => !seen.has(x.id))]; });
          lastId.current = messages.at(-1)!.id;
        }
      } catch { /* offline: try again next tick */ }
    };
    const iv = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(iv); };
  }, [conversationId]);

  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  async function pickImage(f: File | undefined) {
    if (!f) return;
    setUploading(true); setErr(undefined);
    const fd = new FormData(); fd.append("file", f);
    const r = await uploadChatImageAction(fd);
    setUploading(false);
    if (r.ok) setImg({ key: r.key, sig: r.sig, preview: URL.createObjectURL(f) });
    else setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
    if (fileRef.current) fileRef.current.value = "";
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() && !img) return;
    const body = { text: text.trim() || undefined, image: img ? { key: img.key, sig: img.sig } : undefined };
    const tempId = `tmp-${msgs.length}-${text.length}`;
    // optimistic bubble
    setMsgs((m) => [...m, { id: tempId, mine: true, text: body.text ?? null, image: img?.key ?? null, at: new Date().toISOString(), read: false }]);
    setText(""); setImg(undefined); setErr(undefined);
    start(async () => {
      const r = await sendMessageAction(conversationId, body);
      if (r.ok) {
        setMsgs((m) => m.map((x) => (x.id === tempId ? r.message : x)));
        lastId.current = r.message.id;
      } else {
        setMsgs((m) => m.filter((x) => x.id !== tempId));
        setText(body.text ?? "");
        setErr(t.has(`err_${r.error}`) ? t(`err_${r.error}`) : t("err_generic"));
      }
    });
  }

  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale === "bn" ? "bn-BD" : "en-GB", { hour: "numeric", minute: "2-digit" });
  const day = (iso: string) => new Date(iso).toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-4 sm:px-5" data-testid="chat-messages" aria-live="polite">
        {!revealed && <p className="mx-auto flex max-w-sm items-center justify-center gap-1.5 rounded-full bg-sun/20 px-3 py-1.5 text-center text-xs" data-testid="phone-hidden"><Lock className="size-3.5" /> {t("phoneHidden")}</p>}
        {!msgs.length && <p className="py-10 text-center text-sm text-muted">{t("startHint")}</p>}
        {msgs.map((m, i) => {
          const newDay = i === 0 || day(msgs[i - 1].at) !== day(m.at);
          return (
            <div key={m.id}>
              {newDay && <p className="my-3 text-center text-[11px] font-semibold uppercase tracking-wide text-muted">{day(m.at)}</p>}
              <div className={cn("flex", m.mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[80%] rounded-3xl px-4 py-2 text-sm shadow-sm", m.mine ? "rounded-br-md bg-foreground text-white" : "rounded-bl-md border border-border bg-white", m.id.startsWith("tmp-") && "opacity-60")} data-testid="chat-bubble" data-mine={m.mine}>
                  {m.image && <img src={m.image.startsWith("blob:") ? m.image : `/api/files/${m.image}`} alt={t("photo")} className="mb-1 max-h-64 rounded-2xl" />}
                  {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                  <p className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", m.mine ? "text-white/60" : "text-muted")}>
                    {time(m.at)} {m.mine && (m.read ? <CheckCheck className="size-3" /> : <Check className="size-3" />)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {disabled ? <p className="border-t border-border p-4 text-center text-sm text-muted">{t("disabled")}</p> : (
        <form onSubmit={send} className="border-t border-border bg-white p-3" data-testid="chat-form">
          {img && (
            <div className="relative mb-2 inline-block">
              <img src={img.preview} alt="" className="h-20 rounded-xl" />
              <button type="button" onClick={() => setImg(undefined)} className="absolute -right-2 -top-2 rounded-full bg-foreground p-1 text-white" aria-label={t("removePhoto")}><X className="size-3" /></button>
            </div>
          )}
          {err && <p className="mb-2 text-xs text-danger" role="alert" data-testid="chat-error">{err}</p>}
          <div className="flex items-end gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} data-testid="chat-file" />
            <Button type="button" variant="ghost" size="icon" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label={t("addPhoto")}>{uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}</Button>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder={t("placeholder")} aria-label={t("placeholder")} data-testid="chat-input"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement).requestSubmit(); } }}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-border-strong bg-background px-4 py-2.5 text-sm outline-none focus:border-foreground" />
            <Button type="submit" size="icon" disabled={sending || (!text.trim() && !img)} aria-label={t("send")} data-testid="chat-send"><SendHorizonal /></Button>
          </div>
        </form>
      )}
    </div>
  );
}
