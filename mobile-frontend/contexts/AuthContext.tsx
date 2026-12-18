import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { getSecureItem } from "@/lib/secure-token";
import {
  api,
  apiClient,
  type ProfileUpdate,
  type User,
} from "@/lib/api-client";

export interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<AuthResult>;
  /** Creates the account and signs in. `name` is saved to the profile afterwards. */
  register: (data: {
    username: string;
    email: string;
    password: string;
    name?: string;
  }) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfile: (data: ProfileUpdate) => Promise<AuthResult>;
  changePassword: (current: string, next: string) => Promise<AuthResult>;
  deactivateAccount: () => Promise<AuthResult>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const response = await api.getUserProfile();
    if (response.success && response.data) {
      setUser(response.data);
    }
  }, []);

  // A rejected token (expired or revoked) signs the user out wherever they are.
  useEffect(() => {
    apiClient.setUnauthorizedHandler(() => setUser(null));
    return () => apiClient.setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = await getSecureItem("auth_token");
        if (token) {
          await api.loadToken();
          await refreshUser();
        }
      } catch (error) {
        console.error("Auth init error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    restoreSession();
  }, [refreshUser]);

  const login = async (
    username: string,
    password: string,
  ): Promise<AuthResult> => {
    const response = await api.login(username, password);
    if (response.success && response.data) {
      await api.setToken(response.data.token);
      setUser(response.data.user);
      return { ok: true };
    }
    return {
      ok: false,
      error:
        response.error?.status === 401
          ? "Invalid username or password."
          : (response.error?.message ?? "Sign in failed."),
    };
  };

  const updateProfile = async (data: ProfileUpdate): Promise<AuthResult> => {
    const response = await api.updateUserProfile(data);
    if (response.success && response.data) {
      setUser(response.data);
      return { ok: true };
    }
    return {
      ok: false,
      error: response.error?.message ?? "Could not update the profile.",
    };
  };

  const register = async (data: {
    username: string;
    email: string;
    password: string;
    name?: string;
  }): Promise<AuthResult> => {
    const created = await api.register({
      username: data.username,
      email: data.email,
      password: data.password,
    });
    if (!created.success) {
      return {
        ok: false,
        error: created.error?.message ?? "Could not create the account.",
      };
    }
    const signedIn = await login(data.username, data.password);
    if (!signedIn.ok) {
      return {
        ok: false,
        error:
          "Your account was created, but signing in failed. Please sign in.",
      };
    }
    if (data.name?.trim()) {
      await updateProfile({ name: data.name.trim() });
    }
    return { ok: true };
  };

  const logout = async (): Promise<void> => {
    await api.clearToken();
    setUser(null);
  };

  const changePassword = async (
    current: string,
    next: string,
  ): Promise<AuthResult> => {
    const response = await api.changePassword(current, next);
    return response.success
      ? { ok: true }
      : {
          ok: false,
          error: response.error?.message ?? "Could not change the password.",
        };
  };

  const deactivateAccount = async (): Promise<AuthResult> => {
    if (!user) return { ok: false, error: "Not signed in." };
    const response = await api.deactivateAccount(user.id);
    if (!response.success) {
      return {
        ok: false,
        error: response.error?.message ?? "Could not deactivate the account.",
      };
    }
    await logout();
    return { ok: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        updateProfile,
        changePassword,
        deactivateAccount,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
