"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  LayoutDashboard,
  Search,
  Shield,
  ClipboardList,
  BookOpen,
  Package,
  GitBranch,
  Scale,
  Moon,
  Sun,
  Monitor,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrentUser } from "@/lib/user-context";
import { useActiveProgram } from "@/lib/program-context";
import { pathAllowed } from "@/lib/rbac";
import { useTheme } from "@/lib/theme";
import type { Appearance } from "@/lib/theme-boot";

const commands = [
  {
    id: "dash",
    label: "Home — start here",
    href: "/",
    icon: LayoutDashboard,
    group: "Navigate",
  },
  {
    id: "draft",
    label: "Open next draft",
    href: "/drafting/$section?programId=$program",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "draft25",
    label: "Drafting · 2.5 Clinical Overview",
    href: "/drafting/2.5?programId=$program",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "review",
    label: "Review & sign",
    href: "/review",
    icon: ClipboardList,
    group: "Navigate",
  },
  {
    id: "val",
    label: "Validate & ZIP",
    href: "/validation/$program",
    icon: Package,
    group: "Navigate",
  },
  {
    id: "req",
    label: "Requirements Q&A",
    href: "/requirements",
    icon: GitBranch,
    group: "Navigate",
  },
  {
    id: "ask",
    label: "Ask a requirement",
    href: "/requirements",
    icon: Sparkles,
    group: "Actions",
  },
  {
    id: "toc",
    label: "Plan & sources",
    href: "/programs/$program",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "toc2",
    label: "Plan & sources · VR-220",
    href: "/programs/prg-vr-220",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "audit",
    label: "Audit trail",
    href: "/audit",
    icon: Shield,
    group: "Navigate",
  },
  {
    id: "guide",
    label: "Guidance changes",
    href: "/guidelines",
    icon: Scale,
    group: "Navigate",
  },
  {
    id: "std",
    label: "Health-authority standards",
    href: "/standards",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "sop",
    label: "Company SOPs",
    href: "/sops",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "newd",
    label: "Start a dossier",
    href: "/programs/new",
    icon: BookOpen,
    group: "Actions",
  },
  {
    id: "gov",
    label: "AI model controls",
    href: "/governance",
    icon: Shield,
    group: "Navigate",
  },
  {
    id: "a1",
    label: "Run CMC agent on 3.2.P.8",
    href: "/drafting/3.2.P.8?programId=$program",
    icon: FileText,
    group: "Actions",
  },
  {
    id: "a2",
    label: "Assemble sequence package",
    href: "/validation/$program",
    icon: Package,
    group: "Actions",
  },
  {
    id: "life",
    label: "Lifecycle preview · NX-401",
    href: "/lifecycle/$program",
    icon: Package,
    group: "Navigate",
  },
];

type PaletteItem = {
  id: string;
  label: string;
  href?: string;
  icon: typeof LayoutDashboard;
  group: string;
  run?: () => void;
};

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  const { user } = useCurrentUser();
  const { programId, draftSection } = useActiveProgram();
  const { setAppearance } = useTheme();

  const filtered = useMemo(() => {
    const appearanceCmds: PaletteItem[] = [
      {
        id: "theme-light",
        label: "Appearance: Light",
        icon: Sun,
        group: "Appearance",
        run: () => setAppearance("light" as Appearance),
      },
      {
        id: "theme-dark",
        label: "Appearance: Dark",
        icon: Moon,
        group: "Appearance",
        run: () => setAppearance("dark" as Appearance),
      },
      {
        id: "theme-system",
        label: "Appearance: System",
        icon: Monitor,
        group: "Appearance",
        run: () => setAppearance("system" as Appearance),
      },
    ];
    const resolved: PaletteItem[] = [
      ...commands
        .map((c) => ({
          ...c,
          href: c.href
            .replaceAll("$program", programId)
            .replaceAll("$section", encodeURIComponent(draftSection)),
        }))
        .filter((c) => pathAllowed(user.roleId, c.href)),
      ...appearanceCmds,
    ];
    const query = q.trim().toLowerCase();
    if (!query) return resolved;
    return resolved.filter(
      (c) =>
        c.label.toLowerCase().includes(query) ||
        c.group.toLowerCase().includes(query)
    );
  }, [q, user.roleId, programId, draftSection, setAppearance]);

  useEffect(() => {
    if (!open) {
      setQ("");
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (open) onClose();
        else document.dispatchEvent(new CustomEvent("open-command-palette"));
      }
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => Math.min(i + 1, Math.max(filtered.length - 1, 0)));
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => Math.max(i - 1, 0));
      }
      if (e.key === "Enter" && filtered[active]) {
        e.preventDefault();
        const item = filtered[active];
        if (item.run) item.run();
        else if (item.href) router.push(item.href);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, filtered, active, router]);

  if (!open) return null;

  const groups = [...new Set(filtered.map((c) => c.group))];
  let flatIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="absolute inset-0 bg-chrome/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-lg)] animate-slide-in">
        <div className="flex items-center gap-2 border-b border-line px-3">
          <Search className="h-4 w-4 text-slate" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Jump to screen, section, or action…"
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-soft"
            aria-label="Search commands"
          />
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-meta text-slate">
            esc
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {groups.map((g) => (
            <div key={g} className="mb-2">
              <div className="px-2 py-1 text-meta font-semibold uppercase tracking-wider text-slate-soft">
                {g}
              </div>
              {filtered
                .filter((c) => c.group === g)
                .map((c) => {
                  flatIndex += 1;
                  const idx = flatIndex;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.run) c.run();
                        else if (c.href) router.push(c.href);
                        onClose();
                      }}
                      onMouseEnter={() => setActive(idx)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-body",
                        active === idx
                          ? "bg-accent-soft text-ink"
                          : "hover:bg-accent-soft/50"
                      )}
                    >
                      <c.icon className="h-4 w-4 text-slate" />
                      <span>{c.label}</span>
                    </button>
                  );
                })}
            </div>
          ))}
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-slate">
              No matches
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
