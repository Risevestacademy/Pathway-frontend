import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { loginUser } from "@/lib/api/auth.api";
import { analytics } from "@/lib/monitoring/events";
import { useAuthStore } from "@/lib/stores/authStore";

/**
 * Changing the password or the email ends every session on the backend, this
 * one included. Signing in again with the details just set keeps the person
 * signed in on this device. Resolves false when that fails.
 */
export async function signInAgain(email: string, password: string): Promise<boolean> {
  try {
    const response = await loginUser({ email, password });
    const current = useAuthStore.getState().user;
    useAuthStore.getState().setAuth({ ...current, ...response.user }, response.accessToken);
    return true;
  } catch {
    return false;
  }
}

/** Updates the signed-in account in the store, keeping the session as it is. */
export function updateStoredUser(patch: { email?: string; analyticsEnabled?: boolean }) {
  const { user, accessToken } = useAuthStore.getState();
  if (user && accessToken) useAuthStore.getState().setAuth({ ...user, ...patch }, accessToken);
}

/**
 * Ends the session on this device only (the backend has already ended it).
 * "home" leaves for the landing page, like signing out; "login" asks the
 * person to sign in again and brings them back to Settings.
 */
export function useEndLocalSession() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return async (destination: "home" | "login") => {
    if (destination === "home") {
      // Leave first, so protected pages unmount before their session goes.
      await navigate({ to: "/", replace: true });
      useAuthStore.getState().clearAuth();
    } else {
      // The login page sends signed-in people away, so sign out first.
      useAuthStore.getState().clearAuth();
      await navigate({ to: "/login", search: { redirect: "/settings" }, replace: true });
    }
    analytics.logout();
    queryClient.clear();
  };
}
