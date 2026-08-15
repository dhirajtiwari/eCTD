"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  ChevronRight,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/user-context";

const DEFAULT_PROGRAM = "prg-nx-401";

const nav = [
  {
    label: "Portfolio",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Guidelines",
    items: [
      { href: "/guidelines", label: "Change Feed", icon: Scale },
      { href: "/requirements", label: "Requirement Explorer", icon: GitBranch },
      { href: "/standards", label: "HA Standards Catalog", icon: BookMarked },
      { href: "/sops", label: "SOP Library", icon: FileText },
    ],
  },
  {
    label: "Programs",
    items: [
      {
        href: `/programs/${DEFAULT_PROGRAM}`,
        label: "Content Plan",
        icon: BookOpen,
        match: "/programs/prg",
      },
      {
        href: "/programs/new",
        label: "New dossier",
        icon: BookOpen,
        match: "/programs/new",
      },
      {
        href: `/drafting/3.2.P.8?programId=${DEFAULT_PROGRAM}`,
        label: "Drafting Workspace",
        icon: FileText,
        match: "/drafting",
      },
      { href: "/review", label: "Review Queue", icon: ClipboardList },
      {
        href: `/validation/${DEFAULT_PROGRAM}`,
        label: "Validation & Publish",
        icon: Package,
        match: "/validation",
      },
      {
        href: `/lifecycle/${DEFAULT_PROGRAM}`,
        label: "Lifecycle Preview",
        icon: Layers,
        match: "/lifecycle",
      },
    ],
  },
  {
    label: "Governance",
    items: [
      { href: "/audit", label: "Audit Log", icon: Shield },
      { href: "/governance", label: "Model Governance", icon: Settings2 },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, setUserId, users } = useCurrentUser();

  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-white/5 bg-ink text-white">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-violet shadow-inner">
          <Hexagon className="h-4 w-4 text-white" strokeWidth={2.25} />
        </div>
        <div className="min-w-0">
          <div className="font-display text-[13px] font-semibold tracking-tight">
            Aether eCTD
          </div>
          <div className="truncate text-[10px] text-white/40">
            Agentic submission platform
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Main">
        {nav.map((group) => (
          <div key={group.label} className="mb-4">
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/30">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const matchPath =
                  "match" in item && item.match ? item.match : item.href;
                const active =
                  matchPath === "/"
                    ? pathname === "/"
                    : pathname === matchPath ||
                      pathname.startsWith(matchPath + "/") ||
                      pathname.startsWith(matchPath);
                return (
                  <li key={item.href + item.label}>
                    <Link
                      href={item.href}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors",
                        active
                          ? "bg-white/10 text-white"
                          : "text-white/55 hover:bg-white/5 hover:text-white/90"
                      )}
                    >
                      <item.icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active
                            ? "text-accent"
                            : "text-white/35 group-hover:text-white/60"
                        )}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {active && (
                        <ChevronRight className="h-3 w-3 text-white/30" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/5 p-3 space-y-2">
        <label className="block px-1 text-[10px] font-semibold uppercase tracking-wider text-white/30">
          Act as role
        </label>
        <select
          value={user.id}
          onChange={(e) => setUserId(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-white outline-none focus:border-accent"
          aria-label="Switch active user role"
        >
          {users.map((u) => (
            <option key={u.id} value={u.id} className="bg-ink text-white">
              {u.name} — {u.role}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2.5 rounded-lg bg-white/5 px-2.5 py-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-verified/30 font-mono text-[10px] font-semibold text-verified-soft">
            {user.initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{user.name}</div>
            <div className="truncate text-[10px] text-white/40">{user.role}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
