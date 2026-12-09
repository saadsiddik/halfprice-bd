"use client";

import { useEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useStoredValue } from "@/hooks/use-stored-value";

const THEMES = ["dark", "light"] as const;

export function ThemeToggle() {
  const t = useTranslations("nav");
  const [theme, setTheme] = useStoredValue("theme", "dark", THEMES);

  // Keep <html class="light"> in sync (initial value is set by the inline script before paint).
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);

  return (
    <button
      type="button"
      aria-label={t("theme")}
      onClick={() => setTheme(theme === "light" ? "dark" : "light")}
      className="grid size-10 place-items-center rounded-full hover:bg-surface"
    >
      {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
    </button>
  );
}
