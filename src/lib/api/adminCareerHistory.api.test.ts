import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { fetchCareerHistory } from "./adminCareers.api";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

const version = {
  version: 3,
  publishedAt: "2026-12-09T08:44:28.049Z",
  isLive: true,
  sessionId: "ses-1",
  submittedBy: "Ada Lovelace",
  approvedBy: "Grace Hopper",
  revisionCount: 4,
  changeSummary: "1 career, 1 pathway, 2 stages published",
};

describe("fetchCareerHistory", () => {
  it("reads a page of versions and the cursor for the next", async () => {
    let query = "";
    server.use(
      http.get("*/admin/careers/career-1/history", ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({ versions: [version], nextCursor: "next" });
      }),
    );

    const page = await fetchCareerHistory("career-1", { cursor: "abc", limit: 10 });

    expect(page).toEqual({ versions: [version], nextCursor: "next" });
    expect(query).toContain("cursor=abc");
    expect(query).toContain("limit=10");
  });

  it("treats a missing cursor as the last page", async () => {
    server.use(
      http.get("*/admin/careers/career-1/history", () =>
        HttpResponse.json({ versions: [], nextCursor: null }),
      ),
    );

    expect((await fetchCareerHistory("career-1")).nextCursor).toBeNull();
  });

  it.each([
    [403, "Only reviewers and above can see a career’s history."],
    [404, "This career no longer exists."],
  ])("explains a %s in plain words", async (status, message) => {
    server.use(
      http.get("*/admin/careers/career-1/history", () => new HttpResponse(null, { status })),
    );

    await expect(fetchCareerHistory("career-1")).rejects.toThrow(message);
  });
});
