"use client";

import { UserProvider } from "@/lib/user-context";
import { ProgramProvider } from "@/lib/program-context";
import { ThemeProvider } from "@/lib/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <UserProvider>
        <ProgramProvider>{children}</ProgramProvider>
      </UserProvider>
    </ThemeProvider>
  );
}
