"use client";

import type { Capability } from "@/lib/rbac";
import { useCurrentUser } from "@/lib/user-context";

export function Can({
  cap,
  children,
}: {
  cap: Capability;
  children: React.ReactNode;
}) {
  const { can } = useCurrentUser();
  if (!can(cap)) return null;
  return <>{children}</>;
}
