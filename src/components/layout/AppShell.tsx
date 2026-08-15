"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "./CommandPalette";
import { WorkflowStrip } from "./WorkflowStrip";
import { UserProvider } from "@/lib/user-context";
import { ProgramProvider } from "@/lib/program-context";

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

  useEffect(() => {
    const open = () => setCmdOpen(true);
    document.addEventListener("open-command-palette", open);
    return () => document.removeEventListener("open-command-palette", open);
  }, []);

  return (
    <UserProvider>
      <ProgramProvider>
        <div className="flex h-screen overflow-hidden bg-paper">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar
              title={title}
              subtitle={subtitle}
              onCommandOpen={() => setCmdOpen(true)}
              actions={actions}
            />
            <WorkflowStrip />
            <main className="app-canvas min-h-0 flex-1 overflow-y-auto">
              {children}
            </main>
          </div>
          <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
        </div>
      </ProgramProvider>
    </UserProvider>
  );
}
