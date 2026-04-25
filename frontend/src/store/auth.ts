import { create } from "zustand";
import { api, getToken, setToken } from "../lib/api";
import type { User } from "../lib/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  ready: boolean;
  error: string | null;
  hasToken: boolean;
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (email: string, password: string, display: string) => Promise<boolean>;
  updateProfile: (displayName: string) => Promise<boolean>;
  logout: () => void;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: false,
  ready: false,
  error: null,
  hasToken: Boolean(getToken()),
  init: async () => {
    if (!getToken()) {
      set({ ready: true });
      return;
    }
    set({ loading: true });
    try {
      const u = await api.me();
      set({ user: u, loading: false, ready: true });
    } catch {
      setToken(null);
      set({ user: null, loading: false, ready: true, hasToken: false });
    }
  },
  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      set({ user: res.user, loading: false, hasToken: true });
      return true;
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : "Login failed" });
      return false;
    }
  },
  signup: async (email, password, display) => {
    set({ loading: true, error: null });
    try {
      const res = await api.signup(email, password, display);
      setToken(res.token);
      set({ user: res.user, loading: false, hasToken: true });
      return true;
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : "Signup failed" });
      return false;
    }
  },
  updateProfile: async (displayName) => {
    set({ loading: true, error: null });
    try {
      const user = await api.updateMe(displayName);
      set({ user, loading: false });
      return true;
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : "Update failed" });
      return false;
    }
  },
  logout: () => {
    setToken(null);
    set({ user: null, hasToken: false });
  },
}));
