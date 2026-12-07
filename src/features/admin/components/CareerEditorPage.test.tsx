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

const liveResource = {
  id: "res-1",
  title: "Testing 101",
  url: "https://example.com/course",
  type: "COURSE",
  provider: "Example Academy",
  costStatus: "PAID",
  status: "ACTIVE",
  lastCheckedDate: "2026-11-01T00:00:00.000Z",
};

/** The parts of a resource that only the learner endpoints return. */
const extras = {
  description: "A first course.",
  certificationCost: "50",
  curationRationale: "Covers the basics.",
};

/** A career whose two steps share one resource. */
function serveResources({ published = true } = {}) {
  serve();
  const step = (id: string) => ({
    id,
    order: 1,
    title: id,
    skills: [],
    resources: [liveResource],
  });
  const notFound = () => new HttpResponse(null, { status: 404 });
  server.use(
    http.get("*/admin/careers/career-1", () =>
      HttpResponse.json({
        ...career,
        pathway: { id: "path-1", title: "Roadmap", steps: [step("step-1"), step("step-2")] },
      }),
    ),
    http.get("*/pathway-steps/step-1", () =>
      published
        ? HttpResponse.json({ resources: [{ ...liveResource, ...extras }] })
        : notFound(),
    ),
    http.get("*/pathways/path-1/resources/res-1", () =>
      published
        ? HttpResponse.json({ outcomes: ["Write a test"], estimatedWeeks: 3 })
        : notFound(),
    ),
  );
}

const openResources = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
};

describe("CareerEditorPage resources", () => {
  it("submits an edited resource without losing the fields the form doesn’t show", async () => {
    serveResources();
    renderPage();
    await openResources();
    expect(screen.getByText("Used in 2 steps")).toBeTruthy();

    await click("Edit");
    const name = await screen.findByLabelText("Title");
    await userEvent.clear(name);
    await userEvent.type(name, "Testing 102");
    await click("Save resource");
    await click("Submit changes for review");

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    expect(saved!.changes).toEqual([
      {
        contentType: "RESOURCE",
        contentId: "res-1",
        snapshot: {
          schemaVersion: 1,
          title: "Testing 102",
          description: "A first course.",
          url: "https://example.com/course",
          type: "COURSE",
          provider: "Example Academy",
          costStatus: "PAID",
          certificationCost: "50",
          curationRationale: "Covers the basics.",
          lastCheckedDate: "2026-11-01T00:00:00.000Z",
          status: "ACTIVE",
          estimatedWeeks: 3,
          badgeImageUrl: null,
          outcomes: ["Write a test"],
        },
      },
    ]);
  });

  it("won’t open a resource whose details can’t all be loaded", async () => {
    serveResources({ published: false });
    renderPage();
    await openResources();

    await click("Edit");

    expect(await screen.findByText(/couldn’t load all of this resource/)).toBeTruthy();
    expect(screen.queryByLabelText("Title")).toBeNull();
  });
});

describe("CareerEditorPage adding and deleting resources", () => {
  it("saves a new resource under a temporary id", async () => {
    serveResources();
    renderPage();
    await openResources();

    await click("Add resource");
    const fill = async (label: string, value: string) => {
      await userEvent.click(screen.getByLabelText(label));
      await userEvent.paste(value);
    };
    await fill("Title", "Test Book");
    await fill("Link", "https://example.com/book");
    await fill("Provider", "Example Press");
    await fill("Why this resource", "Thorough.");
    await click("Save resource");
    expect(screen.getByText("Used in 0 steps")).toBeTruthy();
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      {
        contentType: "RESOURCE",
        contentId: "new-1",
        snapshot: { title: "Test Book", status: "ACTIVE", outcomes: [] },
      },
    ]);
  });

  it("deletes a live resource by withdrawing it", async () => {
    serveResources();
    renderPage();
    await openResources();

    await click("Edit");
    await userEvent.click(await screen.findByRole("button", { name: "Delete resource" }));
    expect(screen.queryByText("Testing 101")).toBeNull();
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      { contentId: "res-1", snapshot: { status: "WITHDRAWN", outcomes: ["Write a test"] } },
    ]);
  });

  it("says checking links isn’t connected", async () => {
    serveResources();
    renderPage();
    await openResources();

    await click("Check links now");

    expect(screen.getByText(/Checking links isn’t connected yet/)).toBeTruthy();
  });
});

/** A published career with one stage holding both steps. */
function serveRoadmap() {
  serveResources();
  server.use(
    http.get("*/pathways/path-1", () =>
      HttpResponse.json({
        id: "path-1",
        stages: [
          {
            id: "stage-1",
            title: "Foundations",
            description: "",
            order: 1,
            steps: [{ id: "step-1" }, { id: "step-2" }],
          },
        ],
      }),
    ),
  );
}

const openRoadmap = async () => {
  await title();
  await userEvent.click(screen.getByRole("tab", { name: "Roadmap" }));
};

const paste = async (label: string, value: string) => {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.paste(value);
};

describe("CareerEditorPage roadmap", () => {
  it("submits a new step in its stage, linked to a new resource", async () => {
    serveRoadmap();
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
    await click("Add resource");
    await paste("Title", "Test Book");
    await paste("Link", "https://example.com/book");
    await paste("Provider", "Example Press");
    await paste("Why this resource", "Thorough.");
    await click("Save resource");

    await userEvent.click(screen.getByRole("tab", { name: "Roadmap" }));
    await click("Add step");
    await paste("Step title", "Automate");
    await paste("Learning objective", "Write a script.");
    await paste("Expected activity", "Automate one test.");
    await userEvent.click(screen.getByLabelText("Test Book"));
    // The dialog's button, not the one that opened it.
    await userEvent.click(screen.getAllByRole("button", { name: "Add step" }).at(-1)!);
    await click("Submit changes for review");

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    expect(saved!.changes).toMatchObject([
      { contentType: "RESOURCE", contentId: "new-1", snapshot: { id: "new-1" } },
      {
        contentType: "PATHWAY_STEP",
        contentId: "new-2",
        snapshot: {
          id: "new-2",
          pathwayId: "path-1",
          stageId: "stage-1",
          resourceIds: ["new-1"],
        },
      },
    ]);
  });

  it("won’t delete a stage that still has steps", async () => {
    serveRoadmap();
    renderPage();
    await openRoadmap();

    await click("Edit stage");

    const remove = screen.getByRole<HTMLButtonElement>("button", { name: "Delete stage" });
    expect(remove.disabled).toBe(true);
  });

  it("deletes a step", async () => {
    serveRoadmap();
    renderPage();
    await openRoadmap();

    await click("Edit step-2");
    await click("Delete step");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toEqual([
      {
        contentType: "PATHWAY_STEP",
        contentId: "step-2",
        snapshot: { schemaVersion: 1, id: "step-2", deleted: true },
      },
    ]);
  });
});

describe("CareerEditorPage blockers", () => {
  const blocker = {
    code: "STEP_HAS_PROGRESS",
    message: "step has progress",
    section: "steps",
    entityId: "step-2",
    entityTitle: "step-2",
    learnersAffected: 3,
  };
  const copy = /Cannot delete: 3 learner\(s\) in progress/;

  const deleteStepAndSubmit = async () => {
    renderPage();
    await openRoadmap();
    await click("Edit step-2");
    await click("Delete step");
    await click("Submit changes for review");
  };

  it("doesn’t submit a blocked delete, and can take it back", async () => {
    serveRoadmap();
    server.use(
      http.get("*/admin/sessions/ses-1/diff", () =>
        HttpResponse.json({ stale: false, sections: [], advisories: [], blockers: [blocker] }),
      ),
    );

    await deleteStepAndSubmit();

    expect(await screen.findByText(copy)).toBeTruthy();
    expect(calls).toEqual(["open", "save"]);

    await click("Keep step-2");

    expect(screen.queryByText(copy)).toBeNull();
    expect(screen.getByRole("button", { name: "Edit step-2" })).toBeTruthy();
  });

  it("shows what the server says blocked the submit", async () => {
    serveRoadmap();
    server.use(
      http.post("*/admin/sessions/ses-1/submit", () =>
        HttpResponse.json(
          { code: "PLAN_BLOCKED", details: { blockers: [blocker] } },
          { status: 400 },
        ),
      ),
    );

    await deleteStepAndSubmit();

    expect(await screen.findByText(copy)).toBeTruthy();
    expect(screen.queryByText("Submitted for review")).toBeNull();
  });
});

describe("CareerEditorPage tasks", () => {
  const liveTask = { id: "task-1", title: "Plan tests", goal: "A plan.", estimatedWeeks: 1 };

  const serveTasks = () => {
    serveRoadmap();
    server.use(
      http.get("*/pathways/path-1/tasks", () =>
        HttpResponse.json({
          pathwayId: "path-1",
          stages: [{ id: "stage-1", steps: [{ id: "step-1", tasks: [liveTask] }] }],
        }),
      ),
      http.get("*/pathways/path-1/tasks/task-1", () =>
        HttpResponse.json({ ...liveTask, whatToMake: ["A doc"], hints: ["Start small."] }),
      ),
    );
  };

  const openTasks = async () => {
    renderPage();
    await openRoadmap();
    await click("Tasks for step-1");
    await screen.findByText("Plan tests");
  };

  it("adds a task after the ones the step has", async () => {
    serveTasks();
    await openTasks();

    await click("Add task");
    await paste("Task title", "Run them");
    await paste("Goal", "A report.");
    await paste("Hints, one per line", "One\nTwo");
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" }).at(-1)!);
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      {
        contentType: "PATHWAY_STEP_TASK",
        contentId: "new-1",
        snapshot: { id: "new-1", stepId: "step-1", order: 2, hints: ["One", "Two"] },
      },
    ]);
  });

  it("keeps what the list leaves out when a task is edited", async () => {
    serveTasks();
    await openTasks();

    await click("Edit task Plan tests");
    await screen.findByLabelText("Task title");
    await paste("Task title", " well");
    await click("Save task");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      {
        contentId: "task-1",
        snapshot: { order: 1, whatToMake: ["A doc"], hints: ["Start small."] },
      },
    ]);
  });
});

describe("CareerEditorPage outlook", () => {
  const row = {
    id: "out-1",
    type: "SALARY",
    geography: "Lagos, Nigeria",
    period: "2025",
    median: "3600000",
    percentile25: "3000000",
    percentile75: "4800000",
    currency: "NGN",
    payPeriod: "year",
    grossOrNet: "gross",
    experienceLevel: "entry-level",
    baseYear: null,
    baseValue: null,
    projectedYear: null,
    projectedValue: null,
    growthPercent: null,
    demandLevel: null,
    updatedAt: "2026-12-01T10:00:00.000Z",
    source: { id: "src-1", name: "Salary survey", url: null, lastCheckedAt: null },
  };

  const openOutlook = async () => {
    serve();
    server.use(
      http.get("*/admin/careers/career-1", () =>
        HttpResponse.json({ ...career, outlook: [row] }),
      ),
    );
    renderPage();
    await title();
    await userEvent.click(screen.getByRole("tab", { name: "Outlook" }));
  };

  it("sends an edited row whole, with its source", async () => {
    await openOutlook();

    await click("Edit Salary, Lagos, Nigeria");
    await userEvent.clear(screen.getByLabelText("Median"));
    await paste("Median", "3900000");
    await click("Save figures");
    await click("Submit changes for review");

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    const fields: Record<string, unknown> = { ...row };
    for (const readOnly of ["id", "updatedAt", "source"]) delete fields[readOnly];
    expect(saved!.changes).toEqual([
      {
        contentType: "OUTLOOK",
        contentId: "out-1",
        snapshot: { schemaVersion: 1, ...fields, median: "3900000", sourceId: "src-1" },
      },
    ]);
  });

  it("adds a row to the career, refusing figures that aren’t numbers", async () => {
    await openOutlook();

    await click("Add figures");
    await paste("Where", "United States");
    await paste("Period", "May 2024");
    await paste("Median", "about 90k");
    await userEvent.click(screen.getAllByRole("button", { name: "Add figures" }).at(-1)!);
    expect(screen.getByText("Use digits only, e.g. 86000.")).toBeTruthy();

    // The error is now part of the field's label.
    await userEvent.clear(screen.getByLabelText(/^Median/));
    await userEvent.paste("90000");
    await userEvent.click(screen.getAllByRole("button", { name: "Add figures" }).at(-1)!);
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      {
        contentType: "OUTLOOK",
        contentId: "new-1",
        snapshot: { id: "new-1", careerId: "career-1", type: "SALARY", median: "90000" },
      },
    ]);
  });

  it("deletes a row", async () => {
    await openOutlook();

    await click("Edit Salary, Lagos, Nigeria");
    await click("Delete figures");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toEqual([
      {
        contentType: "OUTLOOK",
        contentId: "out-1",
        snapshot: { schemaVersion: 1, id: "out-1", deleted: true },
      },
    ]);
  });
});
