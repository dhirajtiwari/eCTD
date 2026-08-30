"use client";

import Link from "next/link";
import { Shield } from "lucide-react";
import { useCurrentUser } from "@/lib/user-context";
import { navForRole, ROLES } from "@/lib/rbac";
import { useActiveProgram } from "@/lib/program-context";
import { Button } from "@/components/ui/Button";

export function RoleDenied() {
  const { user } = useCurrentUser();
  const { programId } = useActiveProgram();
  const def = ROLES[user.roleId];
  const links = navForRole(user.roleId, programId)
    .flatMap((g) => g.items)
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-lg space-y-4 p-8">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pending-soft">
        <Shield className="h-5 w-5 text-pending" />
      </div>
      <div>
        <h2 className="font-display text-lg font-semibold">
          Outside {def.label.toLowerCase()} workspace
        </h2>
        <p className="mt-1 text-body text-slate">{def.focus}</p>
        <p className="mt-2 text-meta text-slate-soft">
          You are signed in as {user.name}. Screens for other functions stay
          hidden so this workspace matches your accountability. Use Act as in
          the Demo user menu to inspect another persona.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <Link key={l.href + l.label} href={l.href}>
            <Button size="sm" variant="secondary">
              {l.label}
            </Button>
          </Link>
        ))}
      </div>
    </div>
  );
}
