"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  APPEARANCE_KEY,
  resolveTheme,
  type Appearance,
} from "./theme-boot";

type Theme = "light" | "dark";

type Ctx = {
  appearance: Appearance;
  theme: Theme;
  setAppearance: (next: Appearance) => void;
};

const ThemeContext = createContext<Ctx | null>(null);

function readStored(): Appearance {
  try {
    const raw = localStorage.getItem(APPEARANCE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    /* ignore */
  }
  return "system";
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearanceState] = useState<Appearance>("system");
  const [prefersDark, setPrefersDark] = useState(false);

  useEffect(() => {
    const stored = readStored();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setAppearanceState(stored);
    setPrefersDark(mq.matches);
    applyTheme(resolveTheme(stored, mq.matches));

    const onChange = (e: MediaQueryListEvent) => {
      setPrefersDark(e.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    applyTheme(resolveTheme(appearance, prefersDark));
  }, [appearance, prefersDark]);

  const setAppearance = useCallback((next: Appearance) => {
    setAppearanceState(next);
    try {
      localStorage.setItem(APPEARANCE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const theme = resolveTheme(appearance, prefersDark);
  const value = useMemo(
    () => ({ appearance, theme, setAppearance }),
    [appearance, theme, setAppearance]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      appearance: "system" as Appearance,
      theme: "light" as Theme,
      setAppearance: (_next: Appearance) => {},
    };
  }
  return ctx;
}
