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
import type { Program } from "./types";

const STORAGE_KEY = "aether-ectd-program-id";

type Ctx = {
  programId: string;
  programs: Program[];
  setProgramId: (id: string) => void;
  known: (id: string) => boolean;
};

const ProgramContext = createContext<Ctx | null>(null);

function pickKnown(list: Program[], candidate?: string | null): Program | undefined {
  if (!list.length) return undefined;
  if (candidate) {
    const hit = list.find((p) => p.id === candidate || p.code === candidate);
    if (hit) return hit;
  }
  return list.find((p) => p.id === DEFAULT_PROGRAM_ID) ?? list[0];
}

export function ProgramProvider({ children }: { children: React.ReactNode }) {
  const [programId, setProgramIdState] = useState(DEFAULT_PROGRAM_ID);
  const [programs, setPrograms] = useState<Program[]>([]);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
      try {
        const res = await fetch("/api/programs", { cache: "no-store" });
        const data = (await res.json()) as { programs?: Program[] };
        if (cancelled) return;
        const list = data.programs ?? [];
        setPrograms(list);
        const match = pickKnown(list, saved);
        if (match) {
          setProgramIdState(match.id);
          try {
            localStorage.setItem(STORAGE_KEY, match.id);
          } catch {
            /* ignore */
          }
        }
      } catch {
        if (saved && !cancelled) setProgramIdState(saved);
      }
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshPrograms = useCallback(async () => {
    try {
      const res = await fetch("/api/programs", { cache: "no-store" });
      const data = (await res.json()) as { programs?: Program[] };
      setPrograms(data.programs ?? []);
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
    void refreshPrograms();
  }, [refreshPrograms]);

  const known = useCallback(
    (id: string) => programs.some((p) => p.id === id || p.code === id),
    [programs]
  );

  const value = useMemo(
    () => ({ programId, programs, setProgramId, known }),
    [programId, programs, setProgramId, known]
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
      programs: [] as Program[],
      setProgramId: (_id: string) => {},
      known: (_id: string) => true,
    };
  }
  return ctx;
}
