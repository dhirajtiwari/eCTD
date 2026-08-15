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
} from "lucide-react";
import { cn } from "@/lib/utils";

const commands = [
  {
    id: "dash",
    label: "Portfolio Dashboard",
    href: "/",
    icon: LayoutDashboard,
    group: "Navigate",
  },
  {
    id: "draft",
    label: "Drafting Workspace · 3.2.P.8",
    href: "/drafting/3.2.P.8?programId=prg-nx-401",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "draft25",
    label: "Drafting · 2.5 Clinical Overview",
    href: "/drafting/2.5?programId=prg-nx-401",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "review",
    label: "Review Queue",
    href: "/review",
    icon: ClipboardList,
    group: "Navigate",
  },
  {
    id: "val",
    label: "Validation & Publishing · NX-401",
    href: "/validation/prg-nx-401",
    icon: Package,
    group: "Navigate",
  },
  {
    id: "req",
    label: "Requirement Explorer",
    href: "/requirements",
    icon: GitBranch,
    group: "Navigate",
  },
  {
    id: "toc",
    label: "Content Plan / TOC · NX-401",
    href: "/programs/prg-nx-401",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "toc2",
    label: "Content Plan · VR-220",
    href: "/programs/prg-vr-220",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "audit",
    label: "Audit Log / Evidence",
    href: "/audit",
    icon: Shield,
    group: "Navigate",
  },
  {
    id: "guide",
    label: "Guidelines & Change Feed",
    href: "/guidelines",
    icon: Scale,
    group: "Navigate",
  },
  {
    id: "std",
    label: "HA Standards Catalog",
    href: "/standards",
    icon: BookOpen,
    group: "Navigate",
  },
  {
    id: "sop",
    label: "SOP Library",
    href: "/sops",
    icon: FileText,
    group: "Navigate",
  },
  {
    id: "newd",
    label: "New dossier wizard",
    href: "/programs/new",
    icon: BookOpen,
    group: "Actions",
  },
  {
    id: "gov",
    label: "Governance & Model Control",
    href: "/governance",
    icon: Shield,
    group: "Navigate",
  },
  {
    id: "a1",
    label: "Run CMC agent on 3.2.P.8",
    href: "/drafting/3.2.P.8?programId=prg-nx-401",
    icon: FileText,
    group: "Actions",
  },
  {
    id: "a2",
    label: "Assemble sequence package",
    href: "/validation/prg-nx-401",
    icon: Package,
    group: "Actions",
  },
  {
    id: "life",
    label: "Lifecycle cumulative preview · NX-401",
    href: "/lifecycle/prg-nx-401",
    icon: Package,
    group: "Navigate",
  },
];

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

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(query) ||
        c.group.toLowerCase().includes(query)
    );
  }, [q]);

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
        router.push(filtered[active].href);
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
        className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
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
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-slate">
            esc
          </kbd>
        </div>
        <div className="max-h-80 overflow-y-auto p-2">
          {groups.map((g) => (
            <div key={g} className="mb-2">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-soft">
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
                        router.push(c.href);
                        onClose();
                      }}
                      onMouseEnter={() => setActive(idx)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm",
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
