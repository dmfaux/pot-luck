"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useConvex } from "convex/react";
import { api } from "@/convex/_generated/api";

const STORAGE_KEY = "potluck_admin_pw";

interface AdminState {
  /** True once a correct password has been confirmed by the server. */
  isAdmin: boolean;
  /** The confirmed password, passed to admin mutations. Null when not admin. */
  password: string | null;
  /** True once we've finished checking any saved password on load. */
  ready: boolean;
  login: (password: string) => Promise<boolean>;
  logout: () => void;
}

const AdminContext = createContext<AdminState | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const convex = useConvex();
  const [password, setPasswordState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // On load, re-verify any password we stashed last time.
  useEffect(() => {
    const saved =
      typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    if (!saved) {
      setReady(true);
      return;
    }
    convex
      .query(api.admin.verify, { password: saved })
      .then((ok) => {
        if (ok) setPasswordState(saved);
        else localStorage.removeItem(STORAGE_KEY);
      })
      .catch(() => {
        /* offline / not configured yet — stay read-only */
      })
      .finally(() => setReady(true));
  }, [convex]);

  const login = useCallback(
    async (pw: string) => {
      const ok = await convex.query(api.admin.verify, { password: pw });
      if (ok) {
        setPasswordState(pw);
        localStorage.setItem(STORAGE_KEY, pw);
      }
      return ok;
    },
    [convex],
  );

  const logout = useCallback(() => {
    setPasswordState(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <AdminContext.Provider
      value={{ isAdmin: password !== null, password, ready, login, logout }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminState {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within <AdminProvider>");
  return ctx;
}
