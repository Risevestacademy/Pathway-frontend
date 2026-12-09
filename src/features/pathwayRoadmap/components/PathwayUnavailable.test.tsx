import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { renderWithRouter, testQueryClient } from "@/test/renderWithRouter";
import { signIn, signOut } from "@/test/renderApp";
import { queryKeys } from "@/lib/queryKeys";
import type { SavedPathwayDto } from "@/lib/api/progress.api";
import { PathwayUnavailable } from "./PathwayUnavailable";

beforeEach(() => signIn());
afterEach(() => {
  cleanup();
  signOut();
});

const saved = (retired: boolean): SavedPathwayDto[] => [
  {
    career: { id: "c1", slug: "c1", title: "Blockchain Developer", retired },
    isActive: false,
    progress: { completed: 3, total: 10, percentage: 30 },
  },
];

async function renderFor(list: SavedPathwayDto[]) {
  const queryClient = testQueryClient();
  // signIn() signs in as user u1.
  queryClient.setQueryData(queryKeys.progress.saved("u1"), list);
  await renderWithRouter(() => <PathwayUnavailable careerId="c1" />, { queryClient });
}

describe("PathwayUnavailable", () => {
  it("says a saved career has been retired, and that the person's progress is kept (PRD FR-07)", async () => {
    await renderFor(saved(true));

    expect(screen.getByText("Blockchain Developer has been retired")).toBeTruthy();
    expect(screen.getByText(/Your progress is kept: 3 steps of 10 complete/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore other careers" }).getAttribute("href")).toBe("/careers");
  });

  it("says the roadmap is coming soon for a career that isn't retired", async () => {
    await renderFor(saved(false));

    expect(screen.getByText("Roadmap coming soon")).toBeTruthy();
  });
});
