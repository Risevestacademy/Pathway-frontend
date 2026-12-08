import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { LazyPathwayCard } from "./LazyPathwayCard";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/features/savedCareers/components/SaveCareerButton", () => ({
  SaveCareerButton: () => null,
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

let reads: number;
let scrollIntoView: () => void;
let scrollAway: () => void;

beforeEach(() => {
  reads = 0;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        scrollIntoView = () => act(() => callback([{ isIntersecting: true }]));
        scrollAway = () => act(() => callback([{ isIntersecting: false }]));
      }
      observe() {}
      disconnect() {}
    },
  );
  server.use(
    http.get("*/careers/career-1", () => {
      reads += 1;
      return HttpResponse.json({
        overview: {
          title: "QA Engineer",
          description: "Tests software.",
          roleSummary: "Tests things.",
          exampleActivities: [],
          imageUrl: null,
          skills: [{ id: "s1", name: "Testing", importance: "REQUIRED" }],
          topicCount: 1,
          resourceCount: 0,
        },
        projection: [],
        requirements: { courses: [], certifications: [] },
      });
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.unstubAllGlobals();
});

const renderCard = (props: { isRetired?: boolean } = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LazyPathwayCard
        career={{ id: "career-1", slug: "qa", title: "QA Engineer", description: "Tests software." }}
        {...props}
      />
    </QueryClientProvider>,
  );
};

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe("LazyPathwayCard", () => {
  it("reads the career only once the card scrolls into view", async () => {
    renderCard();
    await settle();
    expect(screen.getByRole("heading", { name: "QA Engineer" })).toBeTruthy();
    expect(reads).toBe(0);

    scrollIntoView();

    expect(await screen.findByText("Testing")).toBeTruthy();
    expect(reads).toBe(1);

    scrollAway();
    expect(screen.getByText("Testing")).toBeTruthy();
  });

  it("never reads a retired career, which has no public page", async () => {
    renderCard({ isRetired: true });
    scrollIntoView();
    await settle();

    expect(reads).toBe(0);
  });
});
