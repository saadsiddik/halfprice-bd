"use client";

import { useEffect } from "react";

export function ViewPing({ id }: { id: string }) {
  useEffect(() => {
    const key = `hp:viewed:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch(`/api/listings/${id}/view`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
