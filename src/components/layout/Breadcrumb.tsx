"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useActiveProgram } from "@/lib/program-context";

type Crumb = { href: string; label: string };

function crumbsFor(
  pathname: string,
  program?: { id: string; code: string }
): Crumb[] {
  const home: Crumb = { href: "/", label: "Home" };
  const code = program?.code ?? "Dossier";
  const pid = program?.id;

  if (pathname === "/") return [home];
  if (pathname === "/programs/new") {
    return [home, { href: "/programs/new", label: "Start a dossier" }];
  }
  if (pathname.startsWith("/programs/") && pid) {
    return [home, { href: `/programs/${pid}`, label: code }];
  }
  if (pathname.startsWith("/drafting/") && pid) {
    const section = decodeURIComponent(
      pathname.replace("/drafting/", "").split("/")[0] ?? ""
    );
    return [
      home,
      { href: `/programs/${pid}`, label: code },
      { href: pathname, label: `Draft ${section}` },
    ];
  }
  if (pathname.startsWith("/validation/") && pid) {
    return [
      home,
      { href: `/programs/${pid}`, label: code },
      { href: `/validation/${pid}`, label: "Validate" },
    ];
  }
  if (pathname.startsWith("/lifecycle/") && pid) {
    return [
      home,
      { href: `/programs/${pid}`, label: code },
      { href: `/lifecycle/${pid}`, label: "Lifecycle" },
    ];
  }

  const staticMap: Record<string, string> = {
    "/review": "Review & sign",
    "/requirements": "Requirements",
    "/guidelines": "Guidance changes",
    "/audit": "Audit trail",
    "/governance": "AI model controls",
    "/standards": "HA standards",
    "/sops": "Company SOPs",
  };
  const label = staticMap[pathname];
  if (label) return [home, { href: pathname, label }];
  return [home];
}

export function Breadcrumb() {
  const pathname = usePathname();
  const { programId, programs } = useActiveProgram();
  const program = programs.find((p) => p.id === programId);
  const crumbs = crumbsFor(pathname, program);
  if (crumbs.length < 2) return null;

  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex items-center gap-1 truncate text-meta text-slate">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={`${c.href}-${c.label}`} className="flex items-center gap-1">
              {i > 0 && (
                <span aria-hidden className="text-slate-soft">
                  ›
                </span>
              )}
              {last ? (
                <span aria-current="page" className="truncate text-ink">
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="truncate hover:text-ink">
                  {c.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
