"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  ClipboardList,
  Package,
  GitBranch,
  BookOpen,
  BookMarked,
  Shield,
  Scale,
  Settings2,
  Hexagon,
  Layers,
  FolderPlus,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { navForRole, type RoleNavItem } from "@/lib/rbac";
import { UserMenu } from "./UserMenu";

const COLLAPSE_KEY = "aether-sidebar-collapsed";

const ICONS: Record<string, typeof LayoutDashboard> = {
  Home: LayoutDashboard,
  Draft: FileText,
  "Open draft": FileText,
  "Review & sign": ClipboardList,
  "Validate & ZIP": Package,
  "Start a dossier": FolderPlus,
  "Company SOPs": FileText,
  "Guidance changes": Scale,
  "Audit trail": Shield,
  "AI model controls": Settings2,
  "Plan & sources": BookOpen,
  "Lifecycle view": Layers,
  "Requirements Q&A": GitBranch,
  "HA standards": BookMarked,
};

function itemIcon(item: RoleNavItem) {
  return ICONS[item.label] ?? FileText;
}

function pathForcesCollapse(pathname: string) {
  return pathname.startsWith("/drafting") || pathname.startsWith("/review");
}

export function Sidebar({
  open = true,
  onNavigate,
}: {
  open?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useCurrentUser();
  const { programId, programs, setProgramId, draftHref } = useActiveProgram();
  const activeProgram =
    programs.find((p) => p.id === programId) ?? programs[0];
  const nav = navForRole(user.roleId, programId);

  const [prefCollapsed, setPrefCollapsed] = useState(false);
  const [expandOverride, setExpandOverride] = useState(false);

  useEffect(() => {
    try {
      setPrefCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    setExpandOverride(false);
  }, [pathname]);

  const routeCollapse = pathForcesCollapse(pathname);
  const collapsed = expandOverride ? false : routeCollapse || prefCollapsed;

  const toggleRail = () => {
    if (routeCollapse && !expandOverride) {
      setExpandOverride(true);
      return;
    }
    const next = !collapsed;
    setPrefCollapsed(next);
    setExpandOverride(false);
    try {
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  return (
    <aside
      data-open={open ? "true" : "false"}
      data-collapsed={collapsed ? "true" : "false"}
      className={cn(
        "app-nav-drawer flex h-full shrink-0 flex-col border-r border-white/5 bg-chrome text-white md:relative md:translate-x-0",
        "w-[240px] md:transition-[width] md:duration-200",
        collapsed ? "md:w-16" : "md:w-[240px]"
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2.5 px-3 py-4",
          collapsed && "md:flex-col md:px-2"
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-violet shadow-inner">
          <Hexagon className="h-4 w-4 text-white" strokeWidth={2.25} />
        </div>
        <div className={cn("min-w-0 flex-1", collapsed && "md:hidden")}>
          <div className="font-display text-body font-semibold tracking-tight">
            Aether eCTD
          </div>
        </div>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Close navigation"
          onClick={onNavigate}
        >
          <X className="h-4 w-4" />
        </button>
        <button
          type="button"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white md:inline-flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={toggleRail}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Main">
        {nav.map((group) => (
          <div key={group.label} className={cn("mb-3", collapsed && "md:mb-2")}>
            <div
              className={cn(
                "mb-1 px-2 text-meta font-semibold uppercase tracking-[0.12em] text-white/35",
                collapsed && "md:hidden"
              )}
            >
              {group.label}
            </div>
            {group.label === "This dossier" && programs.length > 0 && (
              <select
                value={activeProgram?.id ?? programId}
                onChange={(e) => {
                  setProgramId(e.target.value);
                  if (
                    pathname.startsWith("/programs/") ||
                    pathname.startsWith("/validation/") ||
                    pathname.startsWith("/lifecycle/") ||
                    pathname.startsWith("/drafting/")
                  ) {
                    router.push(`/programs/${e.target.value}`);
                  }
                }}
                className={cn(
                  "mb-1.5 w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-meta text-white outline-none focus:border-accent",
                  collapsed && "md:hidden"
                )}
                aria-label="Choose dossier"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id} className="bg-chrome text-white">
                    {p.code}
                  </option>
                ))}
              </select>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = itemIcon(item);
                const href = item.href.includes("/drafting/")
                  ? draftHref
                  : item.href;
                const active =
                  item.match === "/"
                    ? pathname === "/"
                    : item.match === "/programs/"
                      ? pathname.startsWith("/programs/") &&
                        !pathname.startsWith("/programs/new")
                      : pathname === item.match ||
                        pathname.startsWith(item.match + "/") ||
                        pathname.startsWith(item.match);
                return (
                  <li key={item.href + item.label}>
                    <Link
                      href={href}
                      title={item.label}
                      onClick={onNavigate}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-body transition-colors",
                        collapsed && "md:justify-center md:px-0",
                        active
                          ? "bg-white/10 text-white"
                          : "text-white/55 hover:bg-white/5 hover:text-white/90"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active
                            ? "text-white"
                            : "text-white/40 group-hover:text-white/70"
                        )}
                      />
                      <span
                        className={cn(
                          "flex-1 truncate",
                          collapsed && "md:hidden"
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/5 p-2">
        <UserMenu collapsed={collapsed} />
      </div>
    </aside>
  );
}
