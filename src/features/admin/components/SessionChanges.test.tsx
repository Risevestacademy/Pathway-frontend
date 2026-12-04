import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DiffValue, SessionDiff } from "../adminSessions.types";
import { SessionChanges } from "./SessionChanges";

afterEach(cleanup);

function renderChange(before: unknown, after: unknown) {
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
                field: "roleSummary",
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
