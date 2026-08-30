"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { stepFromPathForRole, workflowForRole } from "@/lib/rbac";
import { useActiveProgram } from "@/lib/program-context";
import { useCurrentUser } from "@/lib/user-context";
import { cn } from "@/lib/utils";

export function WorkflowStrip() {
  const pathname = usePathname();
  const { programId, draftHref } = useActiveProgram();
  const { roleId } = useCurrentUser();
  const steps = workflowForRole(roleId);
  const current = stepFromPathForRole(roleId, pathname);

  if (!steps.length) return null;

  return (
    <nav
      aria-label="Role workflow"
      className="shrink-0 border-b border-line/80 bg-surface-2/80 px-3 py-1.5"
    >
      <ol className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto">
        {steps.map((s, i) => {
          const active = current === s.id;
          const href =
            s.id === "draft" ? draftHref : s.href(programId);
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
                  "flex items-center gap-1.5 rounded-full px-2 py-1 text-meta whitespace-nowrap transition-colors",
                  active
                    ? "bg-chrome text-white"
                    : "text-slate hover:bg-surface hover:text-ink"
                )}
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full font-mono text-meta",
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
