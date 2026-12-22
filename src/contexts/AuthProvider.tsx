"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { AuthUserInfo } from "@/components/AuthModal";

interface AuthContextType {
  user: AuthUserInfo | null;
  setUser: (user: AuthUserInfo | null | ((prev: AuthUserInfo | null) => AuthUserInfo | null)) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cachedUser: AuthUserInfo | null = null;
    try {
      const raw = localStorage.getItem("np_session_user");
      if (raw) {
        cachedUser = JSON.parse(raw) as AuthUserInfo;
        if (cachedUser?.username) setUser(cachedUser);
      }
    } catch {}

    fetch("/api/auth")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { user?: AuthUserInfo | null } | null) => {
        if (d?.user) {
          setUser(d.user);
          try {
            localStorage.setItem("np_session_user", JSON.stringify(d.user));
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}