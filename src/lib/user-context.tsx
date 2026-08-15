"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { USERS, type AppUser } from "./users";

const STORAGE_KEY = "aether-ectd-user-id";

type Ctx = {
  user: AppUser;
  setUserId: (id: string) => void;
  users: AppUser[];
};

const UserContext = createContext<Ctx | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserIdState] = useState(USERS[0].id);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && USERS.some((u) => u.id === saved)) {
        setUserIdState(saved);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setUserId = useCallback((id: string) => {
    setUserIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const user = useMemo(
    () => USERS.find((u) => u.id === userId) ?? USERS[0],
    [userId]
  );

  const value = useMemo(
    () => ({ user, setUserId, users: USERS }),
    [user, setUserId]
  );

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export function useCurrentUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    return {
      user: USERS[0],
      setUserId: (_id: string) => {},
      users: USERS,
    };
  }
  return ctx;
}
