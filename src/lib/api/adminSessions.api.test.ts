import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  EditSessionError,
  discardEditSession,
  fetchEditSession,
  fetchOpenDraftSession,
  fetchReviewQueue,
  fetchSessionDiff,
  fetchSessionSnapshots,
  openEditSession,
  publishEditSession,
  rebaseEditSession,
  reviewEditSession,
  saveSessionDraft,
  submitEditSession,
} from "./adminSessions.api";
import type { EditSession } from "../../features/admin/adminSessions.types";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const session: EditSession = {
  id: "ses-1",
  contextType: "CAREER",
  contextId: "career-1",
  status: "DRAFT",
  createdById: "user-1",
  createdCareer: false,
  createdAt: "2026-10-30T11:00:00.000Z",
  updatedAt: "2026-10-30T12:00:00.000Z",
  submittedAt: null,
  publishedAt: null,
  revisions: [
    {
      id: "rev-1",
      contentType: "CAREER",
      contentId: "career-1",
      status: "DRAFT",
      baseVersion: 3,
      updatedAt: "2026-10-30T12:00:00.000Z",
    },
  ],
};

const input = { contextType: "CAREER", contextId: "career-1" } as const;

const refreshFails = () =>
  http.post("*/auth/refresh", () => HttpResponse.json({}, { status: 401 }));

const caught = async (promise: Promise<unknown>) =>
  (await promise.catch((e: unknown) => e)) as EditSessionError;

describe("openEditSession", () => {
  it("POSTs the context and returns the new session", async () => {
    let received: unknown;
    server.use(
      http.post("*/admin/sessions", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(session);
      }),
    );

    await expect(openEditSession(input)).resolves.toEqual(session);
    expect(received).toEqual(input);
  });

  it("accepts a response wrapped in data", async () => {
    server.use(http.post("*/admin/sessions", () => HttpResponse.json({ data: session })));

    await expect(openEditSession(input)).resolves.toEqual(session);
  });

  it("says which session is already open so it can be resumed", async () => {
    server.use(
      http.post("*/admin/sessions", () =>
        HttpResponse.json(
          { code: "SESSION_ALREADY_OPEN", details: { sessionId: "ses-9" } },
          { status: 409 },
        ),
      ),
    );

    const error = await caught(openEditSession(input));

    expect(error).toBeInstanceOf(EditSessionError);
    expect(error.message).toBe("You already have an open draft for this.");
    expect(error.code).toBe("SESSION_ALREADY_OPEN");
    expect(error.sessionId).toBe("ses-9");
  });

  it.each([
    [400, "UNSUPPORTED_CONTENT_TYPE", "This kind of content can’t be edited yet."],
    [400, "VALIDATION_FAILED", "We couldn’t start editing. Please try again."],
    [403, undefined, "Only editors and above can edit content."],
    [404, undefined, "This content no longer exists."],
    // Other 409 codes are not guessed at.
    [409, "SOMETHING_ELSE", "We couldn’t start editing. Please try again."],
    [500, undefined, "We couldn’t start editing. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(
      http.post("*/admin/sessions", () =>
        HttpResponse.json({ code, message: "raw server text" }, { status }),
      ),
    );

    await expect(openEditSession(input)).rejects.toThrow(message);
  });

  it("explains an expired sign-in once a token refresh fails", async () => {
    server.use(
      http.post("*/admin/sessions", () => HttpResponse.json({}, { status: 401 })),
      refreshFails(),
    );

    await expect(openEditSession(input)).rejects.toThrow(
      "Your session has expired. Sign in again to continue.",
    );
  });

  it("explains a network failure", async () => {
    server.use(http.post("*/admin/sessions", () => HttpResponse.error()));

    await expect(openEditSession(input)).rejects.toThrow(
      "We couldn’t reach the server. Check your connection and try again.",
    );
  });
});

describe("fetchOpenDraftSession", () => {
  it("asks for the context and returns its open draft", async () => {
    let query = "";
    server.use(
      http.get("*/admin/sessions", ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json(session);
      }),
    );

    await expect(fetchOpenDraftSession("CAREER", "career-1")).resolves.toEqual(session);
    expect(query).toBe("?contextType=CAREER&contextId=career-1");
  });

  it("accepts a draft wrapped in data", async () => {
    server.use(http.get("*/admin/sessions", () => HttpResponse.json({ data: session })));

    await expect(fetchOpenDraftSession("CAREER", "career-1")).resolves.toEqual(session);
  });

  it.each([
    ["null", () => HttpResponse.json(null)],
    ["null wrapped in data", () => HttpResponse.json({ data: null })],
    ["an empty body", () => new HttpResponse(null, { status: 200 })],
  ])("returns null when the server answers %s", async (_, respond) => {
    server.use(http.get("*/admin/sessions", respond));

    await expect(fetchOpenDraftSession("CAREER", "career-1")).resolves.toBeNull();
  });

  it("fails on an unreadable answer instead of reporting no draft", async () => {
    server.use(http.get("*/admin/sessions", () => HttpResponse.html("<html></html>")));

    await expect(fetchOpenDraftSession("CAREER", "career-1")).rejects.toThrow(
      "We couldn’t check for an unsaved draft. Please try again.",
    );
  });

  it.each([
    [403, "Only editors and above can edit content."],
    [500, "We couldn’t check for an unsaved draft. Please try again."],
  ])("explains a %i in plain words", async (status, message) => {
    server.use(http.get("*/admin/sessions", () => HttpResponse.json({}, { status })));

    await expect(fetchOpenDraftSession("CAREER", "career-1")).rejects.toThrow(message);
  });
});

describe("fetchEditSession", () => {
  it("returns the session with its revisions", async () => {
    server.use(http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session)));

    await expect(fetchEditSession("ses-1")).resolves.toEqual(session);
  });

  it("accepts a response wrapped in data", async () => {
    server.use(http.get("*/admin/sessions/ses-1", () => HttpResponse.json({ data: session })));

    await expect(fetchEditSession("ses-1")).resolves.toEqual(session);
  });

  it("keeps an unusual id from changing the request path", async () => {
    let path = "";
    server.use(
      http.get("*/admin/sessions/*", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(session);
      }),
    );

    await fetchEditSession("a/b");

    expect(path.endsWith("/admin/sessions/a%2Fb")).toBe(true);
  });

  it.each([
    [403, "FORBIDDEN", "Only the person who made this draft, or a reviewer, can open it."],
    [404, "SESSION_NOT_FOUND", "This draft no longer exists."],
    [500, undefined, "We couldn’t load this draft. Please try again."],
  ])("explains a %i in plain words and keeps the code", async (status, code, message) => {
    server.use(
      http.get("*/admin/sessions/ses-1", () => HttpResponse.json({ code }, { status })),
    );

    const error = await caught(fetchEditSession("ses-1"));

    expect(error.message).toBe(message);
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
  });
});

describe("discardEditSession", () => {
  it("sends DELETE for the session id", async () => {
    let path = "";
    server.use(
      http.delete("*/admin/sessions/*", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json({ message: "Draft discarded" });
      }),
    );

    await expect(discardEditSession("a/b")).resolves.toBeUndefined();
    expect(path.endsWith("/admin/sessions/a%2Fb")).toBe(true);
  });

  it.each([
    [403, undefined, "Only editors and above can edit content."],
    [404, "SESSION_NOT_FOUND", "This draft no longer exists."],
    [409, "INVALID_SESSION_STATE", "Only a draft can be discarded."],
    [409, "SOMETHING_ELSE", "We couldn’t discard this draft. Please try again."],
    [500, undefined, "We couldn’t discard this draft. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(
      http.delete("*/admin/sessions/ses-1", () => HttpResponse.json({ code }, { status })),
    );

    const error = await caught(discardEditSession("ses-1"));

    expect(error).toBeInstanceOf(EditSessionError);
    expect(error.message).toBe(message);
    expect(error.code).toBe(code);
  });
});

const rebased = {
  sessionId: "ses-1",
  rebased: true,
  revisions: [{ ...session.revisions[0], baseVersion: 4, wasStale: true }],
};

describe("rebaseEditSession", () => {
  it("POSTs to the session and returns what moved", async () => {
    let method = "";
    server.use(
      http.post("*/admin/sessions/ses-1/rebase", ({ request }) => {
        method = request.method;
        return HttpResponse.json(rebased);
      }),
    );

    await expect(rebaseEditSession("ses-1")).resolves.toEqual(rebased);
    expect(method).toBe("POST");
  });

  it("accepts a response wrapped in data", async () => {
    server.use(
      http.post("*/admin/sessions/ses-1/rebase", () => HttpResponse.json({ data: rebased })),
    );

    await expect(rebaseEditSession("ses-1")).resolves.toEqual(rebased);
  });

  it("keeps an unusual id from changing the request path", async () => {
    let path = "";
    server.use(
      http.post("*/admin/sessions/*", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(rebased);
      }),
    );

    await rebaseEditSession("a/b");

    expect(path.endsWith("/admin/sessions/a%2Fb/rebase")).toBe(true);
  });

  it("fails on an unreadable answer", async () => {
    server.use(
      http.post("*/admin/sessions/ses-1/rebase", () => HttpResponse.json({ data: null })),
    );

    await expect(rebaseEditSession("ses-1")).rejects.toThrow(
      "We couldn’t update this draft to the latest version. Please try again.",
    );
  });

  it.each([
    [403, undefined, "Only editors and above can edit content."],
    [
      403,
      "NOT_SESSION_CREATOR",
      "Only the person who made this draft can update it to the latest version.",
    ],
    [404, "SESSION_NOT_FOUND", "This draft no longer exists."],
    [409, "INVALID_SESSION_STATE", "Only a draft can be updated to the latest version."],
    [500, undefined, "We couldn’t update this draft to the latest version. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(
      http.post("*/admin/sessions/ses-1/rebase", () =>
        HttpResponse.json({ code }, { status }),
      ),
    );

    const error = await caught(rebaseEditSession("ses-1"));

    expect(error.message).toBe(message);
    expect(error.code).toBe(code);
  });
});

const post = (action: string, body: object, status = 200) =>
  http.post(`*/admin/sessions/ses-1/${action}`, () => HttpResponse.json(body, { status }));

describe("submitEditSession", () => {
  const submitted = { ...session, status: "IN_REVIEW" };

  it("POSTs to the session and returns it", async () => {
    server.use(post("submit", submitted));

    await expect(submitEditSession("ses-1")).resolves.toEqual(submitted);
  });

  it("keeps an unusual id from changing the request path", async () => {
    let path = "";
    server.use(
      http.post("*/admin/sessions/*", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(submitted);
      }),
    );

    await submitEditSession("a/b");

    expect(path.endsWith("/admin/sessions/a%2Fb/submit")).toBe(true);
  });

  it.each(["VALIDATION_FAILED", "PLAN_BLOCKED"])(
    "passes on what the server said was wrong for %s",
    async (code) => {
      const details = { anything: ["the server sends"] };
      server.use(post("submit", { code, details }, 400));

      const error = await caught(submitEditSession("ses-1"));

      expect(error.code).toBe(code);
      expect(error.details).toEqual(details);
    },
  );

  it.each([
    [400, "VALIDATION_FAILED", "Some changes are incomplete. Fix them and submit again."],
    [400, "PLAN_BLOCKED", "Something is blocking these changes. Check the blockers and try again."],
    [409, "SESSION_STALE", "The live content has changed. Update your draft to the latest version first."],
    [409, "INVALID_SESSION_STATE", "Only a draft with saved changes can be submitted."],
    [403, undefined, "Only editors and above can edit content."],
    [404, "SESSION_NOT_FOUND", "This draft no longer exists."],
    [500, undefined, "We couldn’t submit this draft. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(post("submit", { code }, status));

    await expect(submitEditSession("ses-1")).rejects.toThrow(message);
  });
});

describe("reviewEditSession", () => {
  const review = {
    reviewId: "review-1",
    revisionId: null,
    decision: "APPROVED",
    note: "Looks good.",
    sessionStatus: "APPROVED",
    createdAt: "2026-10-30T13:00:00.000Z",
  };

  it("POSTs the decision and note and returns the review", async () => {
    let received: unknown;
    server.use(
      http.post("*/admin/sessions/ses-1/review", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({ data: review }, { status: 201 });
      }),
    );

    await expect(
      reviewEditSession("ses-1", { decision: "APPROVED", note: "Looks good." }),
    ).resolves.toEqual(review);
    expect(received).toEqual({ decision: "APPROVED", note: "Looks good." });
  });

  it.each([
    [400, undefined, "Check your decision and note, then try again. Notes can be up to 2,000 characters."],
    [403, undefined, "Only reviewers and above can review changes."],
    [403, "SELF_REVIEW_NOT_ALLOWED", "You can’t review your own changes. Ask another reviewer."],
    [404, "SESSION_NOT_FOUND", "These changes no longer exist."],
    [409, "INVALID_SESSION_STATE", "These changes are no longer waiting for review."],
    [409, "SESSION_STALE", "The live content has changed, so this can’t be approved. Request changes instead."],
    [500, undefined, "We couldn’t save your review. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(post("review", { code }, status));

    await expect(reviewEditSession("ses-1", { decision: "APPROVED" })).rejects.toThrow(message);
  });
});

describe("publishEditSession", () => {
  const published = {
    sessionId: "ses-1",
    status: "PUBLISHED",
    publishedAt: "2026-10-30T13:30:00.000Z",
    idMap: { "new-1": "res-9" },
    published: [{ contentType: "RESOURCE", contentId: "new-1", realId: "res-9" }],
  };

  it("POSTs to the session and returns the new ids", async () => {
    server.use(post("publish", published));

    await expect(publishEditSession("ses-1")).resolves.toEqual(published);
  });

  it("fails on an unreadable answer", async () => {
    server.use(post("publish", { data: null }));

    await expect(publishEditSession("ses-1")).rejects.toThrow(
      "We couldn’t publish these changes. Please try again.",
    );
  });

  it.each([
    [403, undefined, "Only publishers and above can publish changes."],
    [404, "SESSION_NOT_FOUND", "These changes no longer exist."],
    [409, "INVALID_SESSION_STATE", "Only approved changes can be published."],
    [409, "SESSION_STALE", "The live content has changed since approval, so this can’t be published."],
    // Listed as both 400 and 409, so the code decides.
    [400, "PLAN_BLOCKED", "Something is blocking these changes. Check the blockers before publishing."],
    [409, "PLAN_BLOCKED", "Something is blocking these changes. Check the blockers before publishing."],
    [500, "INTERNAL_SERVER_ERROR", "We couldn’t publish these changes. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(post("publish", { code }, status));

    await expect(publishEditSession("ses-1")).rejects.toThrow(message);
  });
});

describe("fetchSessionDiff", () => {
  const diff = {
    sessionId: "ses-1",
    contextType: "CAREER",
    contextId: "career-1",
    contextTitle: "Senior Frontend Engineer",
    submittedBy: "Chidi E.",
    submittedAt: "2026-10-30T12:30:00.000Z",
    baseVersion: 3,
    liveVersion: 3,
    stale: false,
    blockers: [],
    advisories: [],
    sections: [
      {
        section: "steps",
        contentType: "PATHWAY_STEP",
        changed: [
          {
            entityId: "step-1",
            entityTitle: "UX Designer",
            changes: [
              {
                field: "title",
                label: "Title",
                before: { value: "Frontend Engineer" },
                after: { value: "Senior Frontend Engineer" },
              },
            ],
          },
        ],
        added: [{ id: "new-1", title: "Intro to Docker" }],
        removed: [],
        moved: [{ id: "step-2", title: "Build a portfolio", fromOrder: 3, toOrder: 1 }],
      },
    ],
  };

  const respond = (body: object, status = 200) =>
    http.get("*/admin/sessions/ses-1/diff", () => HttpResponse.json(body, { status }));

  it("returns the changes", async () => {
    server.use(respond(diff));

    await expect(fetchSessionDiff("ses-1")).resolves.toEqual(diff);
  });

  it("accepts a response wrapped in data", async () => {
    server.use(respond({ data: diff }));

    await expect(fetchSessionDiff("ses-1")).resolves.toEqual(diff);
  });

  it("keeps an unusual id from changing the request path", async () => {
    let path = "";
    server.use(
      http.get("*/admin/sessions/*", ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(diff);
      }),
    );

    await fetchSessionDiff("a/b");

    expect(path.endsWith("/admin/sessions/a%2Fb/diff")).toBe(true);
  });

  it("fails on an unreadable answer instead of showing no changes", async () => {
    server.use(respond({ data: null }));

    await expect(fetchSessionDiff("ses-1")).rejects.toThrow(
      "We couldn’t load the changes. Please try again.",
    );
  });

  it.each([
    [403, "Only the person who made these changes, or a reviewer, can see them."],
    [404, "These changes no longer exist."],
    [500, "We couldn’t load the changes. Please try again."],
  ])("explains a %i in plain words", async (status, message) => {
    server.use(respond({}, status));

    await expect(fetchSessionDiff("ses-1")).rejects.toThrow(message);
  });
});

const changes = [
  { contentType: "PATHWAY_STEP", contentId: "step-1", snapshot: { anything: "goes" } },
] as const;

describe("saveSessionDraft", () => {
  const warnings = [
    { contentType: "PATHWAY_STEP", contentId: "step-1", problems: ["title is required"] },
  ];

  it("POSTs the whole set of changes and returns the warnings", async () => {
    let received: unknown;
    server.use(
      http.post("*/admin/sessions/ses-1/draft", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({ ...session, validation: warnings });
      }),
    );

    await expect(saveSessionDraft("ses-1", [...changes])).resolves.toEqual({
      ...session,
      validation: warnings,
    });
    expect(received).toEqual({ changes });
  });

  it("sends resource and source changes next to the career's, as they are", async () => {
    let received: unknown;
    server.use(
      http.post("*/admin/sessions/ses-1/draft", async ({ request }) => {
        received = await request.json();
        return HttpResponse.json(session);
      }),
    );
    const contentChanges = [
      {
        contentType: "RESOURCE" as const,
        contentId: "res-1",
        snapshot: { schemaVersion: 1, title: "Intro to SQL", status: "WITHDRAWN" },
      },
      {
        contentType: "SOURCE" as const,
        contentId: "src-1",
        snapshot: { schemaVersion: 1, name: "NBS", url: null, lastCheckedAt: null },
      },
    ];

    await saveSessionDraft("ses-1", contentChanges);

    expect(received).toEqual({ changes: contentChanges });
  });

  it("reports no warnings when the server sends none", async () => {
    server.use(post("draft", session));

    await expect(saveSessionDraft("ses-1", [])).resolves.toMatchObject({ validation: [] });
  });

  it("passes on which fields the server rejected", async () => {
    const fields = { "changes.0.contentId": "must be a string" };
    server.use(post("draft", { error: "VALIDATION_ERROR", fields }, 400));

    const error = await caught(saveSessionDraft("ses-1", []));

    expect(error.fields).toEqual(fields);
  });

  it.each([
    [400, undefined, "We couldn’t save these changes. Check them and try again."],
    [400, "UNSUPPORTED_CONTENT_TYPE", "This kind of content can’t be edited yet."],
    [403, undefined, "Only editors and above can edit content."],
    [404, "SESSION_NOT_FOUND", "This draft no longer exists."],
    [409, "INVALID_SESSION_STATE", "These changes are no longer a draft, so they can’t be edited."],
    [500, undefined, "We couldn’t save your draft. Please try again."],
  ])("explains a %i (%s) in plain words", async (status, code, message) => {
    server.use(post("draft", { code }, status));

    await expect(saveSessionDraft("ses-1", [])).rejects.toThrow(message);
  });
});

describe("fetchSessionSnapshots", () => {
  const body = {
    sessionId: "ses-1",
    snapshots: [{ revisionId: "rev-1", ...changes[0], updatedAt: "2026-10-30T12:00:00.000Z" }],
  };
  const respond = (answer: object, status = 200) =>
    http.get("*/admin/sessions/ses-1/snapshots", () => HttpResponse.json(answer, { status }));

  it("returns the saved snapshots", async () => {
    server.use(respond(body));

    await expect(fetchSessionSnapshots("ses-1")).resolves.toEqual(body.snapshots);
  });

  it("accepts a response wrapped in data", async () => {
    server.use(respond({ data: body }));

    await expect(fetchSessionSnapshots("ses-1")).resolves.toEqual(body.snapshots);
  });

  it("fails on an unreadable answer instead of reporting nothing saved", async () => {
    server.use(respond({ data: null }));

    await expect(fetchSessionSnapshots("ses-1")).rejects.toThrow(
      "We couldn’t load your saved changes. Please try again.",
    );
  });

  it.each([
    [403, "Only the person who made this draft, or a reviewer, can open it."],
    [404, "This draft no longer exists."],
    [500, "We couldn’t load your saved changes. Please try again."],
  ])("explains a %i in plain words", async (status, message) => {
    server.use(respond({}, status));

    await expect(fetchSessionSnapshots("ses-1")).rejects.toThrow(message);
  });
});

describe("fetchReviewQueue", () => {
  const row = {
    id: "ses-1",
    contextType: "CAREER",
    contextId: "career-1",
    contextTitle: "Data Analyst",
    submittedAt: "2026-12-03T13:34:14.731Z",
    submittedBy: "Amaka Obi",
    revisionCount: 2,
    stale: false,
  };
  const queue = (respond: () => Response) =>
    server.use(http.get("*/admin/sessions/in-review", respond));

  it("asks for the first page without a cursor", async () => {
    let search: string | undefined;
    server.use(
      http.get("*/admin/sessions/in-review", ({ request }) => {
        search = new URL(request.url).search;
        return HttpResponse.json({ sessions: [row], nextCursor: "next-1" });
      }),
    );

    await expect(fetchReviewQueue()).resolves.toEqual({
      sessions: [row],
      nextCursor: "next-1",
    });
    expect(search).toBe("");
  });

  it("sends the limit and cursor", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get("*/admin/sessions/in-review", ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ sessions: [], nextCursor: null });
      }),
    );

    await fetchReviewQueue({ limit: 50, cursor: "next-1" });

    expect(params?.get("limit")).toBe("50");
    expect(params?.get("cursor")).toBe("next-1");
  });

  it("accepts a response wrapped in data, with no next page", async () => {
    queue(() => HttpResponse.json({ data: { sessions: [row] } }));

    await expect(fetchReviewQueue()).resolves.toEqual({ sessions: [row], nextCursor: null });
  });

  it("does not treat an unreadable response as an empty queue", async () => {
    queue(() => HttpResponse.json({}));

    const error = await caught(fetchReviewQueue());

    expect(error.message).toBe("We couldn’t load the review queue. Please try again.");
  });

  it("explains who can see the queue", async () => {
    queue(() => HttpResponse.json({}, { status: 403 }));

    const error = await caught(fetchReviewQueue());

    expect(error.status).toBe(403);
    expect(error.message).toBe("Only reviewers and above can see the review queue.");
  });
});
