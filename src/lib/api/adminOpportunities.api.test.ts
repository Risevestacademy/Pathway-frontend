import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  AdminOpportunityError,
  createAdminOpportunity,
  fetchAdminOpportunities,
  findAdminOpportunity,
  updateAdminOpportunity,
  updateAdminOpportunityStatus,
} from "./adminOpportunities.api";
import type { AdminOpportunityListItem } from "../../features/admin/adminOpportunities.types";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const item = (id: string, overrides: Partial<AdminOpportunityListItem> = {}): AdminOpportunityListItem => ({
  id,
  title: `Listing ${id}`,
  type: "INTERNSHIP",
  organisation: "Northwind",
  location: "Lagos",
  status: "OPEN",
  deadline: "2027-01-31T22:59:59.000Z",
  deadlineUnknown: false,
  verification: "DRAFT",
  verifier: null,
  verifiedAt: null,
  lastCheckedAt: null,
  createdById: "user-1",
  createdAt: "2026-12-01T10:00:00.000Z",
  ...overrides,
});

const full = {
  ...item("abc"),
  description: "Build things.",
  responsibilities: [],
  audience: ["Final-year students"],
  pay: null,
  duration: null,
  startDate: null,
  applyUrl: "https://example.com/apply",
  isPrivateOrg: false,
  careers: [],
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const errorBody = (status: number, code?: string, details?: unknown) =>
  HttpResponse.json(
    { statusCode: status, message: "raw server text", error: "BAD_REQUEST", code, details },
    { status },
  );

describe("fetchAdminOpportunities", () => {
  it("sends the filters and paging it is given", async () => {
    let query = "";
    server.use(
      http.get("*/admin/opportunities", ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({ items: [item("a")], total: 41, page: 3, limit: 20 });
      }),
    );

    const page = await fetchAdminOpportunities({
      verification: "VERIFIED",
      type: "JOB",
      status: "CLOSING_SOON",
      lastCheckedOlderThanDays: 30,
      page: 3,
      limit: 20,
    });

    expect(page).toMatchObject({ total: 41, page: 3, limit: 20 });
    expect(page.items.map((i) => i.id)).toEqual(["a"]);
    const params = new URLSearchParams(query);
    expect(Object.fromEntries(params)).toEqual({
      verification: "VERIFIED",
      type: "JOB",
      status: "CLOSING_SOON",
      lastCheckedOlderThanDays: "30",
      page: "3",
      limit: "20",
    });
  });

  it("copes with a response that leaves out the paging fields", async () => {
    server.use(http.get("*/admin/opportunities", () => HttpResponse.json({ items: [item("a")] })));

    await expect(fetchAdminOpportunities()).resolves.toMatchObject({ total: 1, page: 1 });
  });

  it("explains a refusal", async () => {
    server.use(http.get("*/admin/opportunities", () => errorBody(403)));

    await expect(fetchAdminOpportunities()).rejects.toThrow(
      "Only editors and above can manage opportunities.",
    );
  });
});

describe("findAdminOpportunity", () => {
  it("walks the pages until it finds the listing", async () => {
    const pages: number[] = [];
    server.use(
      http.get("*/admin/opportunities", ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get("page"));
        pages.push(page);
        return HttpResponse.json({
          items: page === 1 ? [item("a"), item("b")] : [item("c")],
          total: 3,
          page,
          limit: 2,
        });
      }),
    );

    await expect(findAdminOpportunity("c")).resolves.toMatchObject({ id: "c" });
    expect(pages).toEqual([1, 2]);
  });

  it("is undefined when the listing isn't there, without looping on a repeated page", async () => {
    let calls = 0;
    server.use(
      http.get("*/admin/opportunities", () => {
        calls += 1;
        return HttpResponse.json({ items: [item("a")], total: 99, page: 1, limit: 1 });
      }),
    );

    await expect(findAdminOpportunity("zzz")).resolves.toBeUndefined();
    expect(calls).toBe(2);
  });
});

describe("createAdminOpportunity", () => {
  const input = {
    title: "Backend Intern",
    type: "INTERNSHIP" as const,
    organisation: "Northwind",
    location: "Lagos",
    description: "Build things.",
    applyUrl: "https://example.com/apply",
    deadlineUnknown: true,
  };

  it("posts the listing and returns the full listing", async () => {
    let received: unknown;
    server.use(
      http.post("*/admin/opportunities", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(full, { status: 201 });
      }),
    );

    await expect(createAdminOpportunity(input)).resolves.toEqual(full);
    expect(received).toEqual(input);
  });

  it.each([
    ["DEADLINE_AND_UNKNOWN", "Choose a deadline or “No deadline (rolling)”, not both."],
    [
      "CAREER_NOT_FOUND",
      "One or more of the linked careers no longer exist. Remove them and try again.",
    ],
  ])("explains a 400 %s and keeps the code", async (code, message) => {
    server.use(http.post("*/admin/opportunities", () => errorBody(400, code)));

    const error = (await createAdminOpportunity(input).catch((e: unknown) => e)) as AdminOpportunityError;

    expect(error).toBeInstanceOf(AdminOpportunityError);
    expect(error.message).toBe(message);
    expect(error.code).toBe(code);
  });

  it("lists the fields a validation error names", async () => {
    server.use(
      http.post("*/admin/opportunities", () =>
        HttpResponse.json(
          {
            statusCode: 400,
            message: "Validation failed",
            error: "VALIDATION_ERROR",
            fields: { applyUrl: "must be a URL address", "audience.0": ["too long", "bad"] },
          },
          { status: 400 },
        ),
      ),
    );

    const error = (await createAdminOpportunity(input).catch((e: unknown) => e)) as AdminOpportunityError;

    expect(error.message).toBe("Some details aren’t valid. Check them and try again.");
    expect(error.problems).toEqual(["Apply link: must be a URL address", "Who can apply: too long, bad"]);
  });

  it("explains a network failure", async () => {
    server.use(http.post("*/admin/opportunities", () => HttpResponse.error()));

    await expect(createAdminOpportunity(input)).rejects.toThrow(
      "We couldn’t reach the server. Check your connection and try again.",
    );
  });
});

describe("updateAdminOpportunity", () => {
  it("patches only the fields it is given", async () => {
    let received: unknown;
    server.use(
      http.patch("*/admin/opportunities/abc", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(full);
      }),
    );

    await updateAdminOpportunity("abc", { title: "New title" });

    expect(received).toEqual({ title: "New title" });
  });

  it("lists what a verified listing would be missing", async () => {
    server.use(
      http.patch("*/admin/opportunities/abc", () =>
        errorBody(400, "OPPORTUNITY_INCOMPLETE", {
          problems: [
            { code: "MISSING_AUDIENCE", field: "audience", message: "Add at least one audience entry" },
            { code: "SOMETHING_NEW", field: "x", message: "Server's own words" },
          ],
        }),
      ),
    );

    const error = (await updateAdminOpportunity("abc", { audience: [] }).catch(
      (e: unknown) => e,
    )) as AdminOpportunityError;

    expect(error.message).toBe(
      "This listing is verified, so it has to stay complete. It would be missing:",
    );
    expect(error.problems).toEqual(["At least one “Who can apply” line", "Server's own words"]);
  });

  it("explains a 404", async () => {
    server.use(http.patch("*/admin/opportunities/abc", () => errorBody(404)));

    await expect(updateAdminOpportunity("abc", { title: "x" })).rejects.toThrow(
      "This listing no longer exists. Refresh the list.",
    );
  });
});

describe("updateAdminOpportunityStatus", () => {
  it("patches the status endpoint with the change", async () => {
    let received: unknown;
    server.use(
      http.patch("*/admin/opportunities/abc/status", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({
          id: "abc",
          verification: "VERIFIED",
          verifiedById: "me",
          verifiedAt: "2026-12-07T10:00:00.000Z",
          lastCheckedAt: null,
        });
      }),
    );

    await expect(
      updateAdminOpportunityStatus("abc", { verification: "VERIFIED" }),
    ).resolves.toMatchObject({ verification: "VERIFIED" });
    expect(received).toEqual({ verification: "VERIFIED" });
  });

  it.each([
    [400, "OPPORTUNITY_INCOMPLETE", undefined, "This listing can’t be verified yet. It still needs:"],
    [
      403,
      "CREATOR_CANNOT_VERIFY",
      undefined,
      "You added this listing, so another reviewer has to verify it. Only admins can verify their own listings.",
    ],
    [
      403,
      undefined,
      undefined,
      "Only reviewers, publishers and admins can verify, withdraw or check listings.",
    ],
    [
      409,
      "INVALID_VERIFICATION_TRANSITION",
      { from: "WITHDRAWN", to: "WITHDRAWN" },
      "This listing is now withdrawn, so that can’t be done. Refresh the list and try again.",
    ],
    [
      409,
      "OPPORTUNITY_CHANGED",
      undefined,
      "Someone else changed this listing just now. Refresh the list and try again.",
    ],
    [500, undefined, undefined, "We couldn’t update this listing. Please try again."],
  ])("explains a %i %s in plain words", async (status, code, details, message) => {
    server.use(
      http.patch("*/admin/opportunities/abc/status", () => errorBody(status, code, details)),
    );

    const error = (await updateAdminOpportunityStatus("abc", { markChecked: true }).catch(
      (e: unknown) => e,
    )) as AdminOpportunityError;

    expect(error.message).toBe(message);
    expect(error.code).toBe(code);
    expect(error.status).toBe(status);
  });

  it("lists what an incomplete listing still needs", async () => {
    server.use(
      http.patch("*/admin/opportunities/abc/status", () =>
        errorBody(400, "OPPORTUNITY_INCOMPLETE", {
          problems: [
            { code: "MISSING_CAREER_LINK", field: "careers", message: "Link at least one career" },
            { code: "DEADLINE_REQUIRED", field: "deadline", message: "Set a deadline" },
          ],
        }),
      ),
    );

    const error = (await updateAdminOpportunityStatus("abc", { verification: "VERIFIED" }).catch(
      (e: unknown) => e,
    )) as AdminOpportunityError;

    expect(error.problems).toEqual([
      "At least one linked career",
      "A deadline, or “No deadline (rolling)” ticked",
    ]);
  });
});
