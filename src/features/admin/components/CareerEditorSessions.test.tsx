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

const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));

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

/** A career whose two steps share one resource. */
function serveResources() {
  serve();
  const step = (id: string) => ({
    id,
    order: 1,
    title: id,
    skills: [],
    resources: [liveResource],
  });
  server.use(
    http.get("*/admin/careers/career-1", () =>
      HttpResponse.json({
        ...career,
        pathway: { id: "path-1", title: "Roadmap", steps: [step("step-1"), step("step-2")] },
      }),
    ),
  );
}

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
  it("submits a new step in its stage, linked to a resource", async () => {
    serveRoadmap();
    renderPage();
    await openRoadmap();

    await click("Add step");
    await paste("Step title", "Automate");
    await paste("Learning objective", "Write a script.");
    await paste("Expected activity", "Automate one test.");
    await userEvent.click(screen.getByLabelText("Testing 101"));
    // The dialog's button, not the one that opened it.
    await userEvent.click(screen.getAllByRole("button", { name: "Add step" }).at(-1)!);
    await click("Submit changes for review");

    await waitFor(() => expect(calls).toEqual(["open", "save", "submit"]));
    expect(saved!.changes).toMatchObject([
      {
        contentType: "PATHWAY_STEP",
        contentId: "new-1",
        snapshot: {
          id: "new-1",
          pathwayId: "path-1",
          stageId: "stage-1",
          resourceIds: ["res-1"],
        },
      },
    ]);
  });

  it("links a step to a resource added in the same draft", async () => {
    serveRoadmap();
    renderPage();
    await screen.findByLabelText("Career title");
    await userEvent.click(screen.getByRole("tab", { name: "Resources" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add resource" }));
    await paste("Title", "Scripting basics");
    await paste("Provider", "Example");
    await paste("Link", "https://example.com/scripting");
    await paste("Why this resource", "Gets you started.");
    await userEvent.type(screen.getByLabelText("Link last checked"), "2025-06-01");
    await click("Apply changes");

    await userEvent.click(screen.getByRole("tab", { name: "Roadmap" }));
    await click("Add step");
    await paste("Step title", "Automate");
    await paste("Learning objective", "Write a script.");
    await paste("Expected activity", "Automate one test.");
    await userEvent.click(screen.getByLabelText("Scripting basics"));
    await userEvent.click(screen.getAllByRole("button", { name: "Add step" }).at(-1)!);
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([
      { contentType: "RESOURCE", contentId: "new-1", snapshot: { id: "new-1" } },
      { contentType: "PATHWAY_STEP", contentId: "new-2", snapshot: { resourceIds: ["new-1"] } },
    ]);
  });

  it("doesn’t reuse a temporary id the saved draft holds", async () => {
    serveRoadmap();
    server.use(
      http.get("*/admin/sessions", () => HttpResponse.json({ data: session() })),
      http.get("*/admin/sessions/ses-1/snapshots", () =>
        HttpResponse.json({
          snapshots: [
            {
              contentType: "PATHWAY_STEP",
              contentId: "new-1",
              snapshot: {
                schemaVersion: 1,
                id: "new-1",
                pathwayId: "path-1",
                stageId: "stage-1",
                order: 3,
                title: "Automate",
                description: null,
                learningObjective: "Write a script.",
                prerequisites: null,
                expectedActivity: "Automate one test.",
                skillIds: [],
                resourceIds: [],
              },
            },
          ],
        }),
      ),
    );
    renderPage();
    await openRoadmap();
    await click("Edit Automate");
    await click("Delete step");

    await userEvent.click(screen.getByRole("tab", { name: "Outlook" }));
    await click("Add figures");
    await paste("Where", "United States");
    await paste("Period", "May 2024");
    await paste("Median", "90000");
    await userEvent.click(screen.getAllByRole("button", { name: "Add figures" }).at(-1)!);
    await click("Save draft");

    await waitFor(() => expect(calls).toContain("save"));
    expect(saved!.changes).toMatchObject([{ contentType: "OUTLOOK", contentId: "new-2" }]);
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

  it("takes a saved step’s new tasks with it when the step is deleted", async () => {
    serveTasks();
    server.use(
      http.get("*/pathways/path-1/tasks", () =>
        HttpResponse.json({
          pathwayId: "path-1",
          stages: [{ id: "stage-1", steps: [{ id: "step-2", tasks: [] }] }],
        }),
      ),
    );
    renderPage();
    await openRoadmap();
    await click("Tasks for step-2");
    await userEvent.click(await screen.findByRole("button", { name: "Add task" }));
    await paste("Task title", "Run them");
    await paste("Goal", "A report.");
    await userEvent.click(screen.getAllByRole("button", { name: "Add task" }).at(-1)!);

    await click("Edit step-2");
    expect(screen.getByText(/also removes the new tasks/)).toBeTruthy();
    await click("Delete step");
    await click("Save draft");

    await waitFor(() => expect(calls).toEqual(["open", "save"]));
    expect(saved!.changes).toMatchObject([{ contentType: "PATHWAY_STEP", contentId: "step-2" }]);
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
        snapshot: { whatToMake: ["A doc"], hints: ["Start small."] },
      },
    ]);
    // Its place in the list may not be its real order, which can't be changed.
    expect(JSON.stringify(saved!.changes)).not.toContain('"order"');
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
