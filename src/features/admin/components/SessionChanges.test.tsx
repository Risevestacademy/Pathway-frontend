import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DiffValue, SessionDiff } from "../adminSessions.types";
import { SessionChanges } from "./SessionChanges";

afterEach(cleanup);

function renderChange(before: unknown, after: unknown, field = "roleSummary") {
  const diff = {
    blockers: [],
    advisories: [],
    sections: [
      {
        section: "career",
        contentType: "CAREER",
        changed: [
          {
            entityId: "c1",
            entityTitle: "Webmaster",
            changes: [
              {
                field,
                label: "Role Summary",
                before: before as DiffValue,
                after: after as DiffValue,
              },
            ],
          },
        ],
        added: [],
        removed: [],
        moved: [],
      },
    ],
  } as unknown as SessionDiff;
  render(<SessionChanges diff={diff} />);
}

describe("SessionChanges values", () => {
  it.each([
    ["wrapped in value", { value: "Kept up" }, { value: "Keep up" }],
    ["sent as they are", "Kept up", "Keep up"],
  ])("shows values %s", (_, before, after) => {
    renderChange(before, after);

    const [old, next] = screen.getAllByRole("definition");
    expect(old.textContent).toBe("Kept up");
    expect(next.textContent).toBe("Keep up");
  });

  it("highlights the word that changed", () => {
    renderChange({ value: "Kept up" }, { value: "Keep up" });

    expect(document.querySelector("del")?.textContent).toBe("Kept");
    expect(document.querySelector("ins")?.textContent).toBe("Keep");
  });

  it("shows an unknown shape rather than pretending it is empty", () => {
    renderChange(null, { text: "Keep up" });

    expect(screen.getByText('{"text":"Keep up"}')).toBeTruthy();
  });
});

describe("SessionChanges quiz answers", () => {
  it("says an answer changed without showing either one", () => {
    renderChange({ value: 1 }, { value: 3 }, "correctIndex");

    expect(screen.getByText("Answer changed")).toBeTruthy();
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
  });
});

describe("SessionChanges resources and sources", () => {
  const resourceSection = (entityId: string, entityTitle: string, changes: unknown[]) => ({
    section: "resources",
    contentType: "RESOURCE",
    changed: [{ entityId, entityTitle, changes }],
    added: [],
    removed: [],
    moved: [],
  });

  function renderResources() {
    const diff = {
      blockers: [],
      advisories: [],
      sections: [
        resourceSection("res-1", "Intro to SQL", [
          { field: "status", label: "Status", before: "ACTIVE", after: "WITHDRAWN" },
          {
            field: "lastCheckedDate",
            label: "Last Checked",
            before: "2025-01-10T09:30:00.000Z",
            after: "2025-06-01T00:00:00.000Z",
          },
        ]),
        resourceSection("res-2", "SQL for analysts", [
          {
            field: "curationRationale",
            label: "Curation Rationale",
            before: null,
            after: "Teaches joins.",
          },
        ]),
        {
          section: "sources",
          contentType: "SOURCE",
          changed: [
            {
              entityId: "src-1",
              entityTitle: "NBS",
              changes: [{ field: "url", label: "URL", before: null, after: "https://nbs.example" }],
            },
          ],
          added: [],
          removed: [],
          moved: [],
        },
      ],
    } as unknown as SessionDiff;
    render(<SessionChanges diff={diff} />);
  }

  it("shows every changed resource under one Resources heading", () => {
    renderResources();

    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Resources",
      "Sources",
    ]);
    expect(screen.getByRole("heading", { name: "Intro to SQL" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "SQL for analysts" })).toBeTruthy();
  });

  it("shows a withdrawal, dates and reasons in the editor's words", () => {
    renderResources();

    expect(screen.getByText("Status before").nextElementSibling?.textContent).toBe("Active");
    expect(screen.getByText("Status after").nextElementSibling?.textContent).toBe("Withdrawn");
    expect(screen.getByText("Link last checked after").nextElementSibling?.textContent).toBe(
      "1 Jun 2025",
    );
    expect(screen.getByText("Why this resource after").nextElementSibling?.textContent).toBe(
      "Teaches joins.",
    );
    expect(screen.getByText("Link after").nextElementSibling?.textContent).toBe(
      "https://nbs.example",
    );
  });
});
