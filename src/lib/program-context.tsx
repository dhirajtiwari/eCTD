"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { DEFAULT_PROGRAM_ID } from "./workflow";

const STORAGE_KEY = "aether-ectd-program-id";

type Ctx = {
  programId: string;
  setProgramId: (id: string) => void;
};

const ProgramContext = createContext<Ctx | null>(null);

export function ProgramProvider({ children }: { children: React.ReactNode }) {
  const [programId, setProgramIdState] = useState(DEFAULT_PROGRAM_ID);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setProgramIdState(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const setProgramId = useCallback((id: string) => {
    if (!id) return;
    setProgramIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({ programId, setProgramId }),
    [programId, setProgramId]
  );

  return (
    <ProgramContext.Provider value={value}>{children}</ProgramContext.Provider>
  );
}

export function useActiveProgram() {
  const ctx = useContext(ProgramContext);
  if (!ctx) {
    return {
      programId: DEFAULT_PROGRAM_ID,
      setProgramId: (_id: string) => {},
    };
  }
  return ctx;
}
