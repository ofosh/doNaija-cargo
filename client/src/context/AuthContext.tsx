import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, type SignUpInput } from "../api";
import { UNAUTHORIZED_EVENT } from "../lib/api";
import { connectSocket, disconnectSocket } from "../lib/socket";
import type { User } from "../lib/types";

type AuthContextValue = {
  isAuthenticated: boolean;
  /** True until the initial session check finishes. */
  isInitializing: boolean;
  user: User | null;
  /** Replace the cached user (after a profile save, for instance). */
  setUser: (user: User) => void;
  refreshUser: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

type GoogleTokenClient = { requestAccessToken: () => void };
type GoogleTokenResponse = { access_token?: string; error?: string };
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (error: { type: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

let gisLoading: Promise<void> | null = null;
function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoading = null;
      reject(new Error("Couldn't load Google sign-in. Check your connection."));
    };
    document.head.appendChild(script);
  });
  return gisLoading;
}

/** Opens Google's popup; resolves with an access token, or null if the user closed it. */
async function getGoogleAccessToken(): Promise<string | null> {
  if (!GOOGLE_CLIENT_ID) throw new Error("Google sign-in isn't configured. Set VITE_GOOGLE_CLIENT_ID and restart.");
  await loadGoogleIdentity();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: "openid email profile",
      callback: (response) => {
        if (response.access_token) resolve(response.access_token);
        else reject(new Error(response.error ?? "Google sign-in failed."));
      },
      error_callback: (error) => {
        if (error.type === "popup_closed") resolve(null);
        else if (error.type === "popup_failed_to_open") reject(new Error("Your browser blocked the sign-in window. Allow popups and try again."));
        else reject(new Error("Google sign-in failed."));
      },
    });
    client.requestAccessToken();
  });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    authApi
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setIsInitializing(false));
  }, []);

  // A 401 anywhere means the session is gone (expired, or revoked by a
  // password change in another tab).
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    connectSocket();
    return () => disconnectSocket();
  }, [userId]);

  const refreshUser = useCallback(async () => {
    try {
      setUser((await authApi.me()).user);
    } catch {
      /* the 401 listener handles a dead session */
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: user !== null,
      isInitializing,
      user,
      setUser,
      refreshUser,
      signIn: async (email, password) => setUser((await authApi.signIn(email, password)).user),
      signUp: async (input) => setUser((await authApi.signUp(input)).user),
      signInWithGoogle: async () => {
        const token = await getGoogleAccessToken();
        if (!token) return; // user closed the popup — not an error
        setUser((await authApi.google(token)).user);
      },
      signOut: async () => {
        await authApi.signOut().catch(() => {});
        setUser(null);
      },
      resetPassword: async (email) => {
        await authApi.forgotPassword(email);
      },
      changePassword: async (currentPassword, newPassword) => {
        await authApi.changePassword(currentPassword, newPassword);
      },
    }),
    [user, isInitializing, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
