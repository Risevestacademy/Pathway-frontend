import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod/mini";
import AdminLoginForm from "../../features/auth/components/AdminLoginForm";
import { isAdminRole } from "../../features/admin/admin.utils";
import { ensureAuthHydrated, loginStaff } from "../../lib/api/auth.api";
import { useAuthStore } from "../../lib/stores/authStore";
import { normalizeRedirect } from "../../lib/utils/route.util";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

const searchSchema = z.object({
  redirect: z.optional(z.string()),
  reason: z.optional(z.literal("signed-out")),
});

export const Route = createFileRoute("/(auth)/admin-login")({
  staticData: { shellVariant: "admin" },
  validateSearch: searchSchema,
  beforeLoad: async () => {
    await ensureAuthHydrated();
    if (isAdminRole(useAuthStore.getState().user?.role)) {
      throw redirect({ to: "/admin", replace: true });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  usePageTitle("Log in to content admin");
  const navigate = useNavigate();
  const { redirect: returnTo, reason } = Route.useSearch();

  return (
    <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <AdminLoginForm
          signedOut={reason === "signed-out"}
          onSubmit={async (credentials) => {
            const { user, accessToken } = await loginStaff(credentials);
            useAuthStore.getState().setAuth(user, accessToken);
            await navigate({
              to: returnTo ? normalizeRedirect(returnTo) : "/admin",
              replace: true,
            });
          }}
        />
      </div>
    </main>
  );
}
