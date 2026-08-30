"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { USERS, USER_STORAGE_KEY, type AppUser } from "./users";
import {
  hasCapability,
  type Capability,
  type RoleId,
} from "./rbac";

type Ctx = {
  user: AppUser;
  roleId: RoleId;
  setUserId: (id: string) => void;
  users: AppUser[];
  can: (cap: Capability) => boolean;
};

const UserContext = createContext<Ctx | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserIdState] = useState(USERS[0].id);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(USER_STORAGE_KEY);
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
      localStorage.setItem(USER_STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const user = useMemo(
    () => USERS.find((u) => u.id === userId) ?? USERS[0],
    [userId]
  );

  const can = useCallback(
    (cap: Capability) => hasCapability(user.roleId, cap),
    [user.roleId]
  );

  const value = useMemo(
    () => ({ user, roleId: user.roleId, setUserId, users: USERS, can }),
    [user, setUserId, can]
  );

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export function useCurrentUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    const user = USERS[0];
    return {
      user,
      roleId: user.roleId,
      setUserId: (_id: string) => {},
      users: USERS,
      can: (cap: Capability) => hasCapability(user.roleId, cap),
    };
  }
  return ctx;
}
