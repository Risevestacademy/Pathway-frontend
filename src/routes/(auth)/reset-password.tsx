import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/mini";
import ResetPasswordComponent from "@/features/auth/components/ResetPassword";
import ChangePasswordComponent from "@/features/auth/components/ChangePassword";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

export const Route = createFileRoute("/(auth)/reset-password")({
  staticData: { shellVariant: "wide" },
  validateSearch: z.object({
    token: z.optional(
      z.union([z.string().check(z.minLength(1)), z.literal("")]),
    ),
  }),
  component: ResetPasswordRoute,
});

function ResetPasswordRoute() {
  const { token } = Route.useSearch();
  usePageTitle(token ? "Choose a new password" : "Reset your password");

  return token ? <ChangePasswordComponent /> : <ResetPasswordComponent />;
}
