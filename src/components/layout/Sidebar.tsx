"use client";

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
  ChevronRight,
  Layers,
  FolderPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, setUserId, users } = useCurrentUser();
  const { programId, programs, setProgramId } = useActiveProgram();
  const activeProgram =
    programs.find((p) => p.id === programId) ?? programs[0];

  const nav = [
    {
      label: "Start here",
      items: [
        { href: "/", label: "Home", icon: LayoutDashboard, match: "/" },
        { href: "/sops", label: "1. Company SOPs", icon: FileText, match: "/sops" },
        {
          href: "/programs/new",
          label: "2. Start a dossier",
          icon: FolderPlus,
          match: "/programs/new",
        },
      ],
    },
    {
      label: "This dossier",
      items: [
        {
          href: `/programs/${programId}`,
          label: "3. Plan & sources",
          icon: BookOpen,
          match: "/programs/",
        },
        {
          href: `/drafting/3.2.P.8?programId=${programId}`,
          label: "4. Draft",
          icon: FileText,
          match: "/drafting",
        },
        { href: "/review", label: "5. Review & sign", icon: ClipboardList, match: "/review" },
        {
          href: `/validation/${programId}`,
          label: "6. Validate & ZIP",
          icon: Package,
          match: "/validation",
        },
        {
          href: `/lifecycle/${programId}`,
          label: "Lifecycle view",
          icon: Layers,
          match: "/lifecycle",
        },
      ],
    },
    {
      label: "Rules & evidence",
      items: [
        { href: "/guidelines", label: "Guidance changes", icon: Scale, match: "/guidelines" },
        {
          href: "/requirements",
          label: "Requirements Q&A",
          icon: GitBranch,
          match: "/requirements",
        },
        { href: "/standards", label: "HA standards", icon: BookMarked, match: "/standards" },
        { href: "/audit", label: "Audit trail", icon: Shield, match: "/audit" },
        {
          href: "/governance",
          label: "AI model controls",
          icon: Settings2,
          match: "/governance",
        },
      ],
    },
  ];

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
            Follow the numbered steps
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Main">
        {nav.map((group) => (
          <div key={group.label} className="mb-4">
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/30">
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
                className="mb-1.5 w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] text-white outline-none focus:border-accent"
                aria-label="Choose dossier for steps 3–6"
              >
                {programs.map((p) => (
                  <option key={p.id} value={p.id} className="bg-ink text-white">
                    {p.code}
                  </option>
                ))}
              </select>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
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
          Act as (demo role)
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
        <p className="px-1 text-[10px] leading-snug text-white/35">
          Demo only. Production would use your SSO login.
        </p>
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
