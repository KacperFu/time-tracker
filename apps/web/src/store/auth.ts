import { create } from "zustand";
import type { User } from "@/api/types";
import { api } from "@/api/client";

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => void;
  restore: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  token: localStorage.getItem("token"),
  loading: true,

  login: async (email, password) => {
    const data = await api.post<{ token: string; user: User }>("/auth/login", { email, password });
    localStorage.setItem("token", data.token);
    set({ user: data.user, token: data.token });
  },

  register: async (email, name, password) => {
    const data = await api.post<{ token: string; user: User }>("/auth/register", { email, name, password });
    localStorage.setItem("token", data.token);
    set({ user: data.user, token: data.token });
  },

  logout: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null });
  },

  restore: async () => {
    const tok = localStorage.getItem("token");
    if (!tok) { set({ loading: false }); return; }
    try {
      const user = await api.get<User>("/auth/me");
      set({ user, token: tok, loading: false });
    } catch {
      localStorage.removeItem("token");
      set({ user: null, token: null, loading: false });
    }
  },
}));
