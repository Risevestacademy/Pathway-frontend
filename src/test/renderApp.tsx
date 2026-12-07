import { http, HttpResponse } from "msw";
import { configure, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRouter,
} from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import { useAuthStore } from "@/lib/stores/authStore";
import { comparisonFor, details, list, pathways } from "./fixtures/careersApi.fixture";
import { testQueryClient } from "./renderWithRouter";
import type { NotificationPreference } from "@/features/settings/settings.types";

const notificationPreferences: NotificationPreference = {
  ROADMAP_UPDATES: { inAppEnabled: true, emailEnabled: false },
  NEW_OPENINGS: { inAppEnabled: false, emailEnabled: true },
  FEEDBACK_REPLIES: { inAppEnabled: true, emailEnabled: true },
  RESOURCE_LINK_PROBLEMS: { inAppEnabled: false, emailEnabled: false },
  LEARNING_REMINDERS: { inAppEnabled: true, emailEnabled: false },
  STREAK_NUDGES: { inAppEnabled: false, emailEnabled: true },
};

configure({ asyncUtilTimeout: 60_000 });

export function apiHandlers() {
  return [
    // Before /careers, which would otherwise take it.
    http.get("*/me/careers", () => HttpResponse.json([])),
    http.get("*/careers", () => HttpResponse.json({ items: list })),
    // Before /careers/:id, which would otherwise take "compare" as an id.
    http.get("*/careers/compare", ({ request }) => {
      const [first = "", second = ""] = (new URL(request.url).searchParams.get("ids") ?? "").split(",");
      return HttpResponse.json(comparisonFor(first, second));
    }),
    http.get("*/careers/:id", ({ params }) => {
      const detail = details[params.id as keyof typeof details];
      return detail
        ? HttpResponse.json(detail)
        : new HttpResponse(null, { status: 404 });
    }),
    http.get("*/careers/:id/pathway", ({ params }) => {
      const pathway = pathways[params.id as string];
      return pathway
        ? HttpResponse.json(pathway)
        : new HttpResponse(null, { status: 404 });
    }),
    http.get("*/me/active-pathway", () =>
      HttpResponse.json({
        career: null,
        pathway: null,
        progress: null,
        steps: [],
      }),
    ),
    http.get("*/fields", () =>
      HttpResponse.json([{ id: "f1", name: "Software", slug: "software" }]),
    ),
    http.get("*/me/pathways", () => HttpResponse.json([])),
    http.get("*/me/notification-preferences", () =>
      HttpResponse.json(notificationPreferences),
    ),
    http.get("*/me/dashboard", () => new HttpResponse(null, { status: 404 })),
    http.post("*/auth/refresh", () => new HttpResponse(null, { status: 401 })),
  ];
}

export function signIn() {
  useAuthStore
    .getState()
    .setAuth({ id: "u1", email: "a@b.c", role: "USER" }, "token");
  useAuthStore.getState().finishHydrating();
}

export function signOut() {
  useAuthStore.setState({ user: null, accessToken: null, isHydrating: false });
}

export async function renderAt(path: string) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  render(
    <QueryClientProvider client={testQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await screen.findByRole("main");
  return router;
}
