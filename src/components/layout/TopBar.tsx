"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, Menu, Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { apiGet } from "@/lib/api-client";
import type { AgentActivity } from "@/lib/types";
import { Can } from "./Can";
import { ThemeToggle } from "./ThemeToggle";
import { Breadcrumb } from "./Breadcrumb";
import { useCurrentUser } from "@/lib/user-context";
import { stepFromPathForRole, workflowForRole } from "@/lib/rbac";
import Link from "next/link";

export function TopBar({
  title,
  subtitle,
  onCommandOpen,
  onMenu,
  actions,
}: {
  title: string;
  subtitle?: string;
  onCommandOpen?: () => void;
  onMenu?: () => void;
  actions?: React.ReactNode;
}) {
  const [live, setLive] = useState(0);
  const pathname = usePathname();
  const { roleId } = useCurrentUser();
  const steps = workflowForRole(roleId);
  const current = stepFromPathForRole(roleId, pathname);
  const stepIdx = steps.findIndex((s) => s.id === current);
  const stepLabel =
    stepIdx >= 0 ? `Step ${stepIdx + 1} of ${steps.length}` : null;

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
    <header className="sticky top-0 z-40 flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line/80 bg-surface/80 px-3 py-2 backdrop-blur-xl md:px-5">
      <div className="flex min-w-0 items-start gap-2">
        <button
          type="button"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-slate hover:text-ink md:hidden"
          aria-label="Open navigation"
          onClick={onMenu}
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <Breadcrumb />
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate font-display text-title font-semibold tracking-tight text-ink">
              {title}
            </h1>
            {stepLabel && (
              <span className="hidden text-meta text-slate sm:inline">
                {stepLabel}
              </span>
            )}
            {live > 0 && (
              <span
                className="hidden text-meta text-slate-soft sm:inline"
                title={`${live} agents running`}
              >
                · {live} running
              </span>
            )}
          </div>
          {subtitle && (
            <p className="hidden truncate text-meta text-slate sm:block">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCommandOpen}
          aria-label="Open command palette"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface-2/80 text-slate hover:text-ink md:hidden"
        >
          <Search className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onCommandOpen}
          aria-label="Open command palette"
          className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-surface-2/80 px-2.5 text-meta text-slate transition-colors hover:border-line-strong hover:text-ink md:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd className="ml-2 rounded border border-line bg-surface px-1 font-mono text-meta text-slate-soft">
            ⌘K
          </kbd>
        </button>

        <ThemeToggle />

        <Can cap="guidelines.view">
          <Link href="/guidelines">
            <Button
              size="sm"
              variant="ghost"
              title="Notifications / change feed"
              aria-label="Notifications / guidance change feed"
            >
              <Bell className="h-4 w-4" aria-hidden />
              <span className="sr-only">Notifications</span>
            </Button>
          </Link>
        </Can>

        {actions}
      </div>
    </header>
  );
}
