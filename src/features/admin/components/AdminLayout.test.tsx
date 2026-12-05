import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdminLayout } from "./AdminLayout";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  Outlet: () => null,
}));

let fullName = "Ada Lovelace";

let canReview = true;
let queue: { data?: unknown[]; hasNextPage: boolean } = { data: [], hasNextPage: false };
const useReviewQueue = vi.fn<(options?: { enabled?: boolean }) => typeof queue>(() => queue);

vi.mock("../hooks/useCurrentMember", () => ({
  useCurrentMember: () => ({ fullName, canReview }),
}));

vi.mock("../hooks/useEditSessions", () => ({
  useReviewQueue: (options?: { enabled?: boolean }) => useReviewQueue(options),
}));

vi.mock("../hooks/useAdminFeedback", () => ({
  useAdminFeedback: () => ({ data: [] }),
}));

afterEach(cleanup);

describe("AdminLayout signed-in name", () => {
  it("shows the signed-in admin's name instead of a generic title", () => {
    fullName = "Ada Lovelace";
    render(<AdminLayout />);

    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.queryByText("Content admin")).toBeNull();
  });

  it("falls back to Admin when there is no name", () => {
    fullName = "";
    render(<AdminLayout />);

    expect(screen.getByText("Admin")).toBeTruthy();
  });
});

describe("AdminLayout review count", () => {
  it("counts what the server's queue holds", () => {
    canReview = true;
    queue = { data: [{}, {}], hasNextPage: false };
    render(<AdminLayout />);

    expect(screen.getByText("2")).toBeTruthy();
  });

  it("marks a count that has more pages behind it", () => {
    queue = { data: [{}, {}], hasNextPage: true };
    render(<AdminLayout />);

    expect(screen.getByText("2+")).toBeTruthy();
  });

  it("does not ask for the queue for someone who can't see it", () => {
    canReview = false;
    queue = { data: undefined, hasNextPage: false };
    render(<AdminLayout />);

    expect(useReviewQueue).toHaveBeenLastCalledWith({ enabled: false });
  });
});
