"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCurrentUser } from "@/lib/user-context";
import { pathAllowed, ROLES } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export function UserMenu({ collapsed = false }: { collapsed?: boolean }) {
  const { user, setUserId, users } = useCurrentUser();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ bottom: 12, left: 12 });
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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Demo user ${user.name}. Open account menu`}
        title={`${user.name} · Act as`}
        onClick={() => {
          const r = ref.current?.getBoundingClientRect();
          if (r) {
            setPos({
              bottom: window.innerHeight - r.top + 8,
              left: Math.min(r.left, window.innerWidth - 260),
            });
          }
          setOpen((v) => !v);
        }}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-white/90 hover:bg-white/10",
          collapsed && "md:justify-center md:px-0"
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-verified/30 font-mono text-meta font-semibold text-verified-soft">
          {user.initials}
        </span>
        <span className={cn("min-w-0 flex-1", collapsed && "md:hidden")}>
          <span className="block truncate text-body font-medium">{user.name}</span>
          <span className="block truncate text-meta text-white/45">
            Demo · {ROLES[user.roleId].label}
          </span>
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Demo user"
          className="fixed z-[80] w-60 overflow-hidden rounded-lg border border-line bg-surface py-1 shadow-[var(--shadow-md)]"
          style={{ bottom: pos.bottom, left: pos.left }}
        >
          <p className="px-3 py-1.5 text-meta font-medium uppercase tracking-wide text-slate">
            Act as (demo)
          </p>
          {users.map((u) => {
            const active = u.id === user.id;
            return (
              <button
                key={u.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  const next = users.find((x) => x.id === u.id);
                  setUserId(u.id);
                  setOpen(false);
                  if (next && !pathAllowed(next.roleId, pathname)) {
                    router.push("/");
                  }
                }}
                className={cn(
                  "flex w-full flex-col items-start px-3 py-2 text-left",
                  active
                    ? "bg-accent-soft text-ink"
                    : "text-ink hover:bg-surface-2"
                )}
              >
                <span className="text-body font-medium">{u.name}</span>
                <span className="text-meta text-slate">{ROLES[u.roleId].label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
