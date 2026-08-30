"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "./CommandPalette";
import { WorkflowStrip } from "./WorkflowStrip";
import { RoleDenied } from "./RoleDenied";
import { useCurrentUser } from "@/lib/user-context";
import { pathAllowed } from "@/lib/rbac";

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const [cmdOpen, setCmdOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useCurrentUser();
  const allowed = pathAllowed(user.roleId, pathname);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    const open = () => setCmdOpen(true);
    document.addEventListener("open-command-palette", open);
    return () => document.removeEventListener("open-command-palette", open);
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-paper">
      {navOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-50 bg-chrome/50 md:hidden"
          onClick={() => setNavOpen(false)}
        />
      )}
      <Sidebar open={navOpen} onNavigate={() => setNavOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={title}
          subtitle={subtitle}
          onCommandOpen={() => setCmdOpen(true)}
          onMenu={() => setNavOpen(true)}
          actions={actions}
        />
        <WorkflowStrip />
        <main className="app-canvas min-h-0 flex-1 overflow-y-auto">
          {allowed ? children : <RoleDenied />}
        </main>
      </div>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
