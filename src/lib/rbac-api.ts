/**
 * Server-side RBAC for mutating API routes.
 * Browser calls send x-user-id. Scripted e2e without a header is not blocked.
 */
import { NextResponse } from "next/server";
import { userById, userByName, type AppUser } from "./users";
import {
  capabilityForApi,
  hasCapability,
  type Capability,
} from "./rbac";

export function userFromRequest(
  request: Request,
  body?: { actor?: string; userId?: string }
): AppUser | undefined {
  const headerId = request.headers.get("x-user-id");
  return (
    userById(headerId) ??
    userById(body?.userId) ??
    userByName(body?.actor)
  );
}

export function forbidUnless(
  user: AppUser | undefined,
  cap: Capability | null
): NextResponse | null {
  if (!cap || !user) return null;
  if (hasCapability(user.roleId, cap)) return null;
  return NextResponse.json(
    {
      error: `Not permitted for ${user.role}. This action is outside your workspace.`,
      capability: cap,
      roleId: user.roleId,
    },
    { status: 403 }
  );
}

export function gateApi(
  request: Request,
  path: string,
  method: string,
  body?: { actor?: string; userId?: string; action?: string }
): NextResponse | null {
  const user = userFromRequest(request, body);
  const cap = capabilityForApi(path, method, body?.action);
  return forbidUnless(user, cap);
}
