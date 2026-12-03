import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  LoginInput,
  RegisterInput,
  SessionUser,
  SetupInfo,
} from "@fullstack/shared";
import { ApiError, api } from "../api/client";

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  needsSetup: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: SessionUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery<SessionUser | null>({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        const result = await api.get<{ user: SessionUser }>("/auth/me");
        return result.user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  const setupQuery = useQuery<SetupInfo>({
    queryKey: ["setup"],
    queryFn: () => api.get<SetupInfo>("/auth/setup"),
    enabled: !meQuery.isLoading && meQuery.data === null,
    retry: false,
  });

  const login = useCallback(
    async (input: LoginInput) => {
      const result = await api.post<{ user: SessionUser }>("/auth/login", input);
      queryClient.setQueryData(["me"], result.user);
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const result = await api.post<{ user: SessionUser }>(
        "/auth/register",
        input,
      );
      queryClient.setQueryData(["me"], result.user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api.post("/auth/logout");
    queryClient.clear();
    queryClient.setQueryData(["me"], null);
  }, [queryClient]);

  const setUser = useCallback(
    (user: SessionUser) => {
      queryClient.setQueryData(["me"], user);
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: meQuery.data ?? null,
      isLoading:
        meQuery.isLoading ||
        (meQuery.data === null && setupQuery.isLoading),
      needsSetup: setupQuery.data?.needsSetup ?? false,
      login,
      register,
      logout,
      setUser,
    }),
    [
      meQuery.data,
      meQuery.isLoading,
      setupQuery.data,
      setupQuery.isLoading,
      login,
      register,
      logout,
      setUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
