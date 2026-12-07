import { afterEach, describe, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import { renderWithRouter } from "@/test/renderWithRouter";
import type { OpportunitySummary } from "../opportunities.type";
import OpportunityCard from "./OpportunityCard";

afterEach(cleanup);

const listing = (overrides: Partial<OpportunitySummary> = {}): OpportunitySummary => ({
  id: "o1",
  title: "Payments Engineering Intern",
  type: "INTERNSHIP",
  organisation: "Acme Pay",
  location: "Lagos",
  status: "OPEN",
  deadline: null,
  summary: "Work on the payments team.",
  ...overrides,
});

describe("OpportunityCard", () => {
  it("tags the card with the careers the listing is linked to (PRD FR-12)", async () => {
    await renderWithRouter(() => (
      <OpportunityCard
        opportunity={listing({
          careers: [
            { id: "c1", title: "Backend Engineer" },
            { id: "c2", title: "QA Engineer" },
          ],
        })}
      />
    ));

    const tags = within(screen.getByRole("list", { name: "Related careers" })).getAllByRole("listitem");
    expect(tags.map((tag) => tag.textContent)).toEqual(["Backend Engineer", "QA Engineer"]);
  });

  it("shows no tag list when the listing has no careers", async () => {
    await renderWithRouter(() => <OpportunityCard opportunity={listing({ careers: [] })} />);

    expect(screen.queryByRole("list", { name: "Related careers" })).toBeNull();
  });
});
