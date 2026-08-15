"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { AgentActivity } from "@/lib/types";

export function TopBar({
  title,
  subtitle,
  onCommandOpen,
  actions,
}: {
  title: string;
  subtitle?: string;
  onCommandOpen?: () => void;
  actions?: React.ReactNode;
}) {
  const [live, setLive] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await apiGet<{ activity: AgentActivity[] }>(
          "/api/agents/activity"
        );
        if (cancelled) return;
        setLive(
          res.activity.filter(
            (a) => a.status === "running" || a.status === "waiting_human"
          ).length
        );
      } catch {
        /* ignore */
      }
    };
    void poll();
    const id = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line/80 bg-surface/80 px-5 backdrop-blur-xl">
      <div className="min-w-0">
        <h1 className="font-display text-[15px] font-semibold tracking-tight text-ink truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="truncate text-[11px] text-slate">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {live > 0 && (
          <div className="mr-1 hidden items-center gap-1.5 rounded-full border border-accent/20 bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-accent" />
            {live} agents active
          </div>
        )}

        <button
          type="button"
          onClick={onCommandOpen}
          aria-label="Open command palette"
          className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-surface-2/80 px-2.5 text-xs text-slate transition-colors hover:border-line-strong hover:text-ink md:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd className="ml-2 rounded border border-line bg-surface px-1 font-mono text-[10px] text-slate-soft">
            ⌘K
          </kbd>
        </button>

        <Link href="/guidelines">
          <Button size="sm" variant="ghost" title="Notifications / change feed">
            <Bell className="h-4 w-4" aria-hidden />
            <span className="sr-only">Notifications</span>
          </Button>
        </Link>

        <Link href="/requirements">
          <Button size="sm" variant="secondary">
            <Sparkles className="h-3.5 w-3.5" />
            Ask a requirement
          </Button>
        </Link>

        {actions}
      </div>
    </header>
  );
}
