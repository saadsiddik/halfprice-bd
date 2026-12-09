"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markAllReadAction } from "@/app/actions/notifications";

export function MarkAllRead() {
  const t = useTranslations("notifications");
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => start(() => markAllReadAction())}>
      {pending ? <Loader2 className="animate-spin" /> : <CheckCheck />} {t("markAll")}
    </Button>
  );
}
