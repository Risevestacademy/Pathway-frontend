import { createFileRoute, redirect } from "@tanstack/react-router";
import SavedCareersPage from "../../features/savedCareers/components/SavedCareersPage";
import { ensureAuthHydrated } from "../../lib/api/auth.api";
import { selectIsAuthenticated, useAuthStore } from "../../lib/stores/authStore";

export const Route = createFileRoute("/careers/saved")({
  beforeLoad: async ({ location }) => {
    await ensureAuthHydrated();
    if (!selectIsAuthenticated(useAuthStore.getState())) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: SavedCareersPage,
});
