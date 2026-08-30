"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import type { Appearance } from "@/lib/theme-boot";
import { cn } from "@/lib/utils";

const OPTIONS: { id: Appearance; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export function ThemeToggle() {
  const { appearance, theme, setAppearance } = useTheme();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, right: 0 });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Current = theme === "dark" ? Moon : Sun;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Appearance: ${appearance}. Open appearance menu`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Appearance"
        onClick={() => {
          const r = ref.current?.getBoundingClientRect();
          if (r) {
            setPos({
              top: r.bottom + 4,
              right: window.innerWidth - r.right,
            });
          }
          setOpen((v) => !v);
        }}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-slate hover:border-line-strong hover:text-ink"
      >
        <Current className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Appearance"
          className="fixed z-[80] w-40 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-[var(--shadow-md)]"
          style={{ top: pos.top, right: pos.right }}
        >
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = appearance === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setAppearance(opt.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-1.5 text-left text-meta",
                  active
                    ? "bg-accent-soft text-ink"
                    : "text-slate hover:bg-surface-2 hover:text-ink"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
