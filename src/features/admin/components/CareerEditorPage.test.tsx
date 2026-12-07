import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { useAdminStore } from "../adminStore";
import { CareerEditorPage } from "./CareerEditorPage";

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  createLink: () => (props: { children: React.ReactNode }) => <a href="/">{props.children}</a>,
}));
vi.mock("../../catalog/hooks/useFields", () => ({
  useFields: () => ({ data: [{ id: "field-1", name: "Technology" }] }),
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const career = {
  id: "career-1",
  slug: "qa-engineer",
  title: "QA Engineer",
  description: "Makes sure software works.",
  roleSummary: "Tests things.",
  exampleActivities: ["Write test cases"],
  typicalEducationNote: null,
  certificationsNote: null,
  targetLevels: ["RECENT_GRAD"],
  status: "PUBLISHED",
  version: 2,
  publishedAt: null,
  updatedAt: "2026-12-01T10:00:00.000Z",
  field: { id: "field-1", name: "Technology", slug: "technology" },
  skills: [{ id: "skill-1", name: "Testing", importance: "NICE_TO_HAVE" }],
  outlook: [],
  pathway: null,
};

const session = (status = "DRAFT", createdCareer = false) => ({
  createdCareer,
  id: "ses-1",
  contextType: "CAREER",
  contextId: "career-1",
  status,
  revisions: [],
});

let calls: string[];
let saved: { changes: { snapshot: { career: { title: string }; skills: unknown[] } }[] } | null;

/** `draft` is the title in an already open draft, if there is one. */
function serve({
  draft,
  stale = false,
  createdCareer = false,
}: { draft?: string; stale?: boolean; createdCareer?: boolean } = {}) {
  let open = Boolean(draft);
  let behind = stale;
  const snapshots = draft
    ? [
        {
          contentType: "CAREER",
          contentId: "career-1",
          snapshot: {
            schemaVersion: 1,
            career: {
              title: draft,
              slug: "qa-engineer",
              description: "Makes sure software works.",
              roleSummary: null,
              fieldId: "field-1",
              targetLevels: [],
              exampleActivities: [],
              typicalEducationNote: null,
              certificationsNote: null,
            },
            skills: [],
          },
        },
      ]
    : [];
  server.use(
    http.get("*/skills", () =>
      HttpResponse.json([
        { id: "skill-1", name: "Testing", description: "Finds defects." },
        { id: "skill-2", name: "SQL", description: null },
      ]),
    ),
    http.get("*/admin/careers", () =>
      HttpResponse.json({ items: [career], total: 1, page: 1, limit: 100 }),
    ),
    http.get("*/admin/careers/career-1", () => HttpResponse.json(career)),
    http.get("*/admin/sessions", () =>
      HttpResponse.json({ data: open ? session("DRAFT", createdCareer) : null }),
    ),
    http.get("*/admin/sessions/ses-1/diff", () =>
      HttpResponse.json({ stale: behind, sections: [], blockers: [], advisories: [] }),
    ),
    http.delete("*/admin/sessions/ses-1", () => {
      calls.push("discard");
      open = false;
      return new HttpResponse(null, { status: 204 });
    }),
    http.post("*/admin/sessions/ses-1/rebase", () => {
      calls.push("rebase");
      behind = false;
      return HttpResponse.json({ sessionId: "ses-1", rebased: true, revisions: [] });
    }),
    http.get("*/admin/sessions/ses-1/snapshots", () => HttpResponse.json({ snapshots })),
    http.post("*/admin/sessions", () => {
      calls.push("open");
      return HttpResponse.json(session());
    }),
    http.post("*/admin/sessions/ses-1/draft", async ({ request }) => {
      calls.push("save");
      saved = (await request.json()) as typeof saved;
      return HttpResponse.json({ ...session(), validation: [] });
    }),
    http.post("*/admin/sessions/ses-1/submit", () => {
      calls.push("submit");
      return HttpResponse.json(session("IN_REVIEW"));
    }),
  );
}

beforeEach(() => {
  navigate.mockReset();
  calls = [];
  saved = null;
  useAdminStore.getState().reset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CareerEditorPage careerId="career-1" />
    </QueryClientProvider>,
  );
}

const title = async () => (await screen.findByLabelText("Career title")) as HTMLInputElement;

describe("CareerEditorPage basics", () => {
  it("shows the live career without opening a session", async () => {
    serve();
    renderPage();

    expect((await title()).value).toBe("QA Engineer");
    expect(calls).toEqual([]);
  });

  it("resumes an open draft", async () => {
    serve({ draft: "Quality Engineer" });
    renderPage();

    expect((await title()).value).toBe("Quality Engineer");
  });

  it("opens a session on the first save and keeps the career's skills", async () => {
    serve();
    renderPage();

    await userEvent.type(await title(), " II");
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes[0].snapshot.career.title).toBe("QA Engineer II");
    expect(saved!.changes[0].snapshot.skills).toEqual([
      { skillId: "skill-1", importance: "NICE_TO_HAVE" },
    ]);
    expect((await title()).value).toBe("QA Engineer II");
  });

  it("saves, then submits for review", async () => {
    serve();
    renderPage();

    await userEvent.type(await title(), " II");
    await userEvent.click(screen.getByRole("button", { name: "Submit changes for review" }));

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    expect(await screen.findByText("Submitted for review")).toBeTruthy();
  });

  it("does not save fields the server would refuse", async () => {
    serve();
    renderPage();

    await userEvent.clear(await title());
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));

    expect(screen.getByText("Add the title.")).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("says why a save was refused when the changes are already in review", async () => {
    serve();
    server.use(
      http.post("*/admin/sessions", () =>
        HttpResponse.json(
          { code: "SESSION_ALREADY_OPEN", details: { sessionId: "ses-1" } },
          { status: 409 },
        ),
      ),
      http.get("*/admin/sessions/ses-1", () => HttpResponse.json(session("IN_REVIEW"))),
    );
    renderPage();

    await userEvent.type(await title(), " II");
    await userEvent.click(screen.getByRole("button", { name: "Save draft" }));

    expect(await screen.findByText(/already waiting/)).toBeTruthy();
    expect(calls).toEqual([]);
  });
});

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("CareerEditorPage discarding a draft", () => {
  it("offers nothing to discard without a draft", async () => {
    serve();
    renderPage();
    await title();

    expect(screen.queryByRole("button", { name: "Discard draft" })).toBeNull();
  });

  it("asks first, then goes back to the live career", async () => {
    serve({ draft: "Quality Engineer" });
    renderPage();
    await title();

    await click("Discard draft");
    expect(calls).toEqual([]);
    await click("Discard");

    await waitFor(async () => expect((await title()).value).toBe("QA Engineer"));
    expect(calls).toEqual(["discard"]);
    expect(screen.queryByRole("button", { name: "Discard draft" })).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("warns that a new career is deleted with its draft, and leaves", async () => {
    serve({ draft: "Quality Engineer", createdCareer: true });
    renderPage();
    await title();

    await click("Discard draft");
    expect(screen.getByText(/deletes the career/)).toBeTruthy();
    await click("Discard");

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/careers" }));
  });

  it("says why it couldn’t discard", async () => {
    serve({ draft: "Quality Engineer" });
    server.use(
      http.delete("*/admin/sessions/ses-1", () => HttpResponse.json({}, { status: 500 })),
    );
    renderPage();
    await title();

    await click("Discard draft");
    await click("Discard");

    expect(await screen.findByText(/couldn’t discard this draft/)).toBeTruthy();
  });
});

describe("CareerEditorPage with a stale draft", () => {
  it("updates it to the latest version, keeping the draft’s values", async () => {
    serve({ draft: "Quality Engineer", stale: true });
    renderPage();
    await title();

    await userEvent.click(
      await screen.findByRole("button", { name: "Update to latest version" }),
    );

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Update to latest version" })).toBeNull(),
    );
    expect(calls).toEqual(["rebase"]);
    expect((await title()).value).toBe("Quality Engineer");
  });
});

const openSkills = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
  await screen.findByText("Finds defects.");
};
const savedSkills = () => saved?.changes[0].snapshot.skills;

describe("CareerEditorPage skills", () => {
  it("lists the career’s skills by name", async () => {
    serve();
    renderPage();
    await openSkills();

    expect(screen.getByText("Testing")).toBeTruthy();
    expect((screen.getByLabelText("Importance of Testing") as HTMLSelectElement).value).toBe(
      "NICE_TO_HAVE",
    );
  });

  it("saves an added skill and a changed importance", async () => {
    serve();
    renderPage();
    await openSkills();

    await userEvent.selectOptions(screen.getByLabelText("Importance of Testing"), "REQUIRED");
    await userEvent.selectOptions(screen.getByLabelText("Skill to add"), "skill-2");
    await click("Add skill");
    await click("Save draft");

    await waitFor(() =>
      expect(savedSkills()).toEqual([
        { skillId: "skill-1", importance: "REQUIRED" },
        { skillId: "skill-2", importance: "REQUIRED" },
      ]),
    );
  });

  it("removes a skill by leaving it out", async () => {
    serve();
    renderPage();
    await openSkills();

    await click("Remove Testing");
    await click("Save draft");

    await waitFor(() => expect(savedSkills()).toEqual([]));
  });

  it("goes back to the live skills when the draft is discarded", async () => {
    serve({ draft: "Quality Engineer" });
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Skills" }));
    expect(await screen.findByText("No skills yet")).toBeTruthy();

    await click("Discard draft");
    await click("Discard");

    expect(await screen.findByText("Testing")).toBeTruthy();
  });
});

const source = {
  id: "source-1",
  name: "Salary Survey",
  url: "https://example.com/survey",
  lastCheckedAt: "2026-11-01T00:00:00.000Z",
};

/** The career with one source behind two of its figures. */
function serveSources(draftName?: string) {
  serve({ draft: draftName ? "QA Engineer" : undefined });
  const outlook = ["o1", "o2"].map((id) => ({ id, type: "SALARY", source }));
  server.use(
    http.get("*/admin/careers/career-1", () => HttpResponse.json({ ...career, outlook })),
  );
  if (!draftName) return;
  server.use(
    http.get("*/admin/sessions/ses-1/snapshots", () =>
      HttpResponse.json({
        snapshots: [
          {
            contentType: "SOURCE",
            contentId: "source-1",
            snapshot: { schemaVersion: 1, ...source, id: undefined, name: draftName },
          },
        ],
      }),
    ),
  );
}

const openSources = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Sources" }));
};

const rename = async (name: string) => {
  await click("Edit");
  const field = screen.getByLabelText("Source name");
  await userEvent.clear(field);
  await userEvent.type(field, name);
  await click("Save source");
};

describe("CareerEditorPage sources", () => {
  it("lists each of the career’s sources once", async () => {
    serveSources();
    renderPage();
    await openSources();

    expect(screen.getAllByText("Salary Survey")).toHaveLength(1);
  });

  it("submits an edited source with the career’s session", async () => {
    serveSources();
    renderPage();
    await openSources();

    await rename("Pay Report");
    await click("Submit changes for review");

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    expect(saved!.changes).toEqual([
      {
        contentType: "SOURCE",
        contentId: "source-1",
        snapshot: {
          schemaVersion: 1,
          name: "Pay Report",
          url: "https://example.com/survey",
          lastCheckedAt: "2026-11-01T00:00:00.000Z",
        },
      },
    ]);
  });

  it("resumes a drafted source, and takes it out once back to the live values", async () => {
    serveSources("Pay Report");
    renderPage();
    await openSources();
    expect(await screen.findByText("Pay Report")).toBeTruthy();

    await rename("Salary Survey");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["save"]));
    expect(saved!.changes).toEqual([]);
  });
});
