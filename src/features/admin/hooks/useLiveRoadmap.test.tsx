import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { Roadmap } from "../careerRoadmap";
import { useLiveRoadmap } from "./useLiveRoadmap";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const base: Roadmap = {
  pathway: { id: "path-1", title: "Roadmap", description: null },
  stages: [],
  steps: [],
};

describe("useLiveRoadmap", () => {
  it("gives up on the stages at once, so the editor isn’t held on loading", async () => {
    let calls = 0;
    server.use(
      http.get("*/pathways/path-1", () => {
        calls += 1;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    // Retrying by default, as the app does.
    const client = new QueryClient({ defaultOptions: { queries: { retry: 3, retryDelay: 0 } } });

    const { result } = renderHook(() => useLiveRoadmap(base), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(result.current.roadmap).toBeUndefined();
    expect(calls).toBe(1);
  });
});
