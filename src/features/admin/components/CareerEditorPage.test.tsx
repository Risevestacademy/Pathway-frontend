import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
  outlook: [
    {
      id: "out-1",
      type: "SALARY",
      geography: "Nigeria",
      period: "2025",
      median: "500000",
      percentile25: null,
      percentile75: null,
      currency: "NGN",
      payPeriod: "MONTH",
      grossOrNet: null,
      experienceLevel: null,
      baseYear: null,
      baseValue: null,
      projectedYear: null,
      projectedValue: null,
      growthPercent: null,
      demandLevel: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
      source: {
        id: "src-1",
        name: "NBS salary survey",
        url: "https://nbs.example/salaries",
        lastCheckedAt: "2025-02-01T00:00:00.000Z",
      },
    },
  ],
  pathway: {
    id: "path-1",
    title: "QA roadmap",
    description: "From zero to tester.",
    steps: [
      {
        id: "step-1",
        order: 1,
        title: "Testing basics",
        description: null,
        learningObjective: "Know the basics.",
        prerequisites: null,
        expectedActivity: "Read.",
        skills: [],
        resources: [
          {
            id: "res-1",
            title: "Intro to testing",
            url: "https://example.com/testing",
            type: "COURSE",
            provider: "Example",
            costStatus: "FREE",
            status: "ACTIVE",
            lastCheckedDate: "2025-01-10T09:30:00.000Z",
          },
        ],
      },
    ],
  },
};

/** The public pathway: it adds a resource's reason, description and certification cost. */
const publicPathway = {
  pathway: {
    id: "path-1",
    careerId: "career-1",
    title: "QA roadmap",
    description: "From zero to tester.",
    steps: [
      {
        ...career.pathway.steps[0],
        description: "",
        resources: [
          {
            ...career.pathway.steps[0].resources[0],
            description: "A first course.",
            certificationCost: null,
            certificationCurrency: null,
            curationRationale: "Covers the basics.",
            skills: [],
          },
        ],
      },
    ],
  },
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
    http.get("*/careers/career-1/pathway", () => HttpResponse.json(publicPathway)),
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

  it("won’t submit a draft career with no steps, even when its stages can’t be read", async () => {
    serve();
    const draftCareer = {
      ...career,
      status: "DRAFT",
      pathway: { id: "path-1", title: "Roadmap", steps: [] },
    };
    server.use(
      http.get("*/admin/careers", () =>
        HttpResponse.json({ items: [draftCareer], total: 1, page: 1, limit: 100 }),
      ),
      http.get("*/admin/careers/career-1", () => HttpResponse.json(draftCareer)),
      http.get("*/pathways/path-1", () => HttpResponse.json({}, { status: 404 })),
    );
    renderPage();

    await userEvent.type(await title(), " II");
    await userEvent.click(screen.getByRole("button", { name: "Submit changes for review" }));

    expect(await screen.findByText(/Add at least one roadmap step/)).toBeTruthy();
    expect(calls).toEqual(["open", "save"]);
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

interface SentChange {
  contentType: string;
  contentId: string;
  snapshot: Record<string, unknown>;
}
const sent = () => (saved as unknown as { changes: SentChange[] } | null)?.changes ?? [];
const sentOf = (contentType: string) => sent().find((c) => c.contentType === contentType);

const openResource = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
  await userEvent.click(await screen.findByRole("button", { name: "Edit Intro to testing" }));
  return screen.findByRole("dialog");
};

describe("CareerEditorPage resources", () => {
  it("sends everything for review, with no note about what stays out", async () => {
    serve();
    renderPage();
    await title();

    expect(screen.queryByText(/included when you submit changes for review/)).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
    expect(screen.queryByText("Not sent for review yet")).toBeNull();
  });

  it("saves an edited resource as a RESOURCE change, keeping its reason", async () => {
    serve();
    renderPage();
    const dialog = await openResource();

    expect((within(dialog).getByLabelText("Why this resource") as HTMLTextAreaElement).value).toBe(
      "Covers the basics.",
    );
    await userEvent.type(within(dialog).getByLabelText("Title"), " II");
    await click("Apply changes");
    expect(await screen.findByText("Changed")).toBeTruthy();
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(sentOf("CAREER")).toBeUndefined();
    expect(sentOf("RESOURCE")).toEqual({
      contentType: "RESOURCE",
      contentId: "res-1",
      snapshot: {
        schemaVersion: 1,
        title: "Intro to testing II",
        url: "https://example.com/testing",
        type: "COURSE",
        provider: "Example",
        costStatus: "FREE",
        status: "ACTIVE",
        lastCheckedDate: "2025-01-10T09:30:00.000Z",
        curationRationale: "Covers the basics.",
        description: "A first course.",
        certificationCost: null,
        certificationCurrency: null,
      },
    });
  });

  it("withdraws a resource", async () => {
    serve();
    renderPage();
    const dialog = await openResource();

    await userEvent.click(within(dialog).getByRole("radio", { name: /Withdrawn/ }));
    await click("Apply changes");
    await click("Save draft");

    await waitFor(() => expect(sentOf("RESOURCE")?.snapshot.status).toBe("WITHDRAWN"));
  });

  it("deletes a live resource by withdrawing it", async () => {
    serve();
    renderPage();
    await openResource();

    await click("Delete resource");
    expect(screen.queryByRole("dialog")).toBeNull();
    await click("Save draft");

    await waitFor(() => expect(sentOf("RESOURCE")?.snapshot.status).toBe("WITHDRAWN"));
    await userEvent.click(screen.getByRole("button", { name: "Edit Intro to testing" }));
    expect(screen.queryByRole("button", { name: "Delete resource" })).toBeNull();
  });

  it("needs a currency with a certification cost", async () => {
    serve();
    renderPage();
    const dialog = await openResource();

    await userEvent.type(within(dialog).getByLabelText("Certification cost"), "150");
    await click("Apply changes");

    const currency = within(dialog).getByLabelText("Currency");
    expect(currency.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(currency.getAttribute("aria-describedby") ?? "")?.textContent,
    ).toMatch(/Add the currency/);
    expect(screen.getByRole("dialog")).toBeTruthy();

    await userEvent.type(currency, "usd");
    await click("Apply changes");
    await click("Save draft");

    await waitFor(() =>
      expect(sentOf("RESOURCE")?.snapshot).toMatchObject({
        certificationCost: "150",
        certificationCurrency: "USD",
      }),
    );
  });

  it("asks for a new checked date when the link is replaced", async () => {
    serve();
    renderPage();
    const dialog = await openResource();

    const link = within(dialog).getByLabelText("Link");
    await userEvent.clear(link);
    await userEvent.type(link, "https://example.com/testing-v2");
    await click("Apply changes");
    expect(within(dialog).getByText(/You changed the link/)).toBeTruthy();

    fireEvent.change(within(dialog).getByLabelText("Link last checked"), {
      target: { value: "2025-06-01" },
    });
    await click("Apply changes");
    await click("Save draft");

    await waitFor(() =>
      expect(sentOf("RESOURCE")?.snapshot).toMatchObject({
        url: "https://example.com/testing-v2",
        lastCheckedDate: "2025-06-01T00:00:00.000Z",
      }),
    );
  });

  it("names the resource when the server refuses to submit it", async () => {
    serve();
    server.use(
      http.post("*/admin/sessions/ses-1/submit", () =>
        HttpResponse.json(
          {
            code: "VALIDATION_FAILED",
            details: {
              problems: [
                {
                  contentType: "RESOURCE",
                  contentId: "res-1",
                  problems: ["certificationCurrency: must be a three-letter ISO 4217 code"],
                },
              ],
            },
          },
          { status: 400 },
        ),
      ),
    );
    renderPage();
    const dialog = await openResource();

    await userEvent.type(within(dialog).getByLabelText("Title"), " II");
    await click("Apply changes");
    await click("Submit changes for review");

    expect(await screen.findByText(/Some changes are incomplete/)).toBeTruthy();
    expect(
      screen.getByText(
        "Intro to testing II: Certification currency must be a three-letter ISO 4217 code.",
      ),
    ).toBeTruthy();
  });

  it("resumes a saved resource change and can take it back", async () => {
    serve({ draft: "QA Engineer" });
    server.use(
      http.get("*/admin/sessions/ses-1/snapshots", () =>
        HttpResponse.json({
          snapshots: [
            {
              contentType: "CAREER",
              contentId: "career-1",
              snapshot: { schemaVersion: 1, career: { ...career, fieldId: "field-1" }, skills: [] },
            },
            {
              contentType: "RESOURCE",
              contentId: "res-1",
              snapshot: { ...publicPathway.pathway.steps[0].resources[0], schemaVersion: 1, status: "WITHDRAWN" },
            },
          ],
        }),
      ),
    );
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Resources" }));

    expect(await screen.findByText("Withdrawn", { selector: "span" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Edit Intro to testing" }));
    await click("Undo my changes");
    await click("Save draft");

    await waitFor(() => expect(calls).toContain("save"));
    expect(sentOf("RESOURCE")).toBeUndefined();
    expect(sentOf("CAREER")).toBeTruthy();
  });
});

const addResource = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
  await userEvent.click(await screen.findByRole("button", { name: "Add resource" }));
  const dialog = await screen.findByRole("dialog");
  // Pasted: typing every key makes the test slow enough to time out.
  const type = async (label: string, value: string) => {
    await userEvent.click(within(dialog).getByLabelText(label));
    await userEvent.paste(value);
  };
  await type("Title", "Testing in practice");
  await type("Provider", "Example");
  await type("Link", "https://example.com/practice");
  await type("Why this resource", "Hands-on work.");
  fireEvent.change(within(dialog).getByLabelText("Link last checked"), {
    target: { value: "2025-06-01" },
  });
  await click("Apply changes");
};

describe("CareerEditorPage adding a resource", () => {
  it("saves it as a RESOURCE change under a temporary id", async () => {
    serve();
    renderPage();
    await addResource();

    expect(screen.getByText("Testing in practice")).toBeTruthy();
    expect(screen.getByText("New")).toBeTruthy();
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(sentOf("RESOURCE")).toMatchObject({
      contentId: "new-1",
      snapshot: {
        schemaVersion: 1,
        id: "new-1",
        title: "Testing in practice",
        url: "https://example.com/practice",
        status: "ACTIVE",
        lastCheckedDate: "2025-06-01T00:00:00.000Z",
        curationRationale: "Hands-on work.",
      },
    });
  });

  it("can be deleted again before it is submitted", async () => {
    serve();
    renderPage();
    await addResource();

    await click("Edit Testing in practice");
    await click("Delete resource");

    expect(screen.queryByText("Testing in practice")).toBeNull();
    expect(screen.queryByText("Unsaved changes")).toBeNull();
  });
});

describe("CareerEditorPage sources", () => {
  it("marks every source with a link as checked today", async () => {
    serve();
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Sources" }));

    await click("Mark all as checked");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    const today = new Date().toISOString().slice(0, 10);
    expect(sentOf("SOURCE")?.snapshot.lastCheckedAt).toMatch(new RegExp(`^${today}T`));
  });

  it("saves an edited source as a SOURCE change", async () => {
    serve();
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Sources" }));
    expect(screen.queryByText("Not sent for review yet")).toBeNull();
    expect(screen.queryByRole("button", { name: /Add source/ })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Edit NBS salary survey" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText("Source name"), " 2025");
    fireEvent.change(within(dialog).getByLabelText("Link last checked"), {
      target: { value: "2025-06-01" },
    });
    await click("Apply changes");
    await click("Save draft");

    await waitFor(() =>
      expect(sentOf("SOURCE")).toEqual({
        contentType: "SOURCE",
        contentId: "src-1",
        snapshot: {
          schemaVersion: 1,
          name: "NBS salary survey 2025",
          url: "https://nbs.example/salaries",
          lastCheckedAt: "2025-06-01T00:00:00.000Z",
        },
      }),
    );
  });
});
