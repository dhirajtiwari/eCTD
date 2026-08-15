"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WORKFLOW_STEPS, stepFromPath, stepHref } from "@/lib/workflow";
import { useActiveProgram } from "@/lib/program-context";
import { cn } from "@/lib/utils";

export function WorkflowStrip() {
  const pathname = usePathname();
  const { programId } = useActiveProgram();
  const current = stepFromPath(pathname);

  return (
    <nav
      aria-label="Authoring steps"
      className="shrink-0 border-b border-line/80 bg-surface-2/80 px-3 py-1.5"
    >
      <ol className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto">
        {WORKFLOW_STEPS.map((s, i) => {
          const active = current === s.id;
          const href = stepHref(s.id, programId);
          return (
            <li key={s.id} className="flex items-center gap-1">
              {i > 0 && (
                <span className="hidden text-slate-soft sm:inline" aria-hidden>
                  →
                </span>
              )}
              <Link
                href={href}
                title={s.hint}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] whitespace-nowrap transition-colors",
                  active
                    ? "bg-ink text-white"
                    : "text-slate hover:bg-surface hover:text-ink"
                )}
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 items-center justify-center rounded-full font-mono text-[9px]",
                    active ? "bg-white/20" : "bg-line text-slate"
                  )}
                >
                  {s.n}
                </span>
                <span className="hidden font-medium md:inline">{s.label}</span>
                <span className="md:hidden">{s.short}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
