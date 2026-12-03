"use client";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface AuthUser { id: string; username: string; email: string; role: "TRADER" | "ADMIN"; }

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const checkSession = useCallback(async () => {
    const { data } = await createClient().auth.getUser();
    const current = data.user;
    setUser(current ? { id: current.id, email: current.email ?? "", username: current.user_metadata?.username ?? current.email?.split("@")[0] ?? "Trader", role: "TRADER" } : null);
    setIsLoading(false);
  }, []);
  useEffect(() => { void checkSession(); }, [checkSession]);
  const login = async (email: string, password: string) => {
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (!error) await checkSession();
    return { success: !error, error: error?.message };
  };
  const register = async (username: string, email: string, password: string) => {
    const { error } = await createClient().auth.signUp({ email, password, options: { data: { username } } });
    if (!error) await checkSession();
    return { success: !error, error: error?.message };
  };
  const logout = async () => { await createClient().auth.signOut(); setUser(null); };
  return { user, isLoading, login, register, logout, checkSession, isAuthenticated: !!user, role: user?.role ?? "GUEST" };
}
