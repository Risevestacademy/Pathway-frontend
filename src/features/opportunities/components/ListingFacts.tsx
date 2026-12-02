import { Link } from "@tanstack/react-router";
import type { Opportunity } from "../opportunities.type";
import { Card } from "./OpportunityPage";

/** Who the listing is for, and the careers it relates to (PRD FR-12). */
export function ListingFacts({ opportunity }: { opportunity: Opportunity }) {
  const audience = opportunity.audience ?? [];
  const careers = opportunity.careers ?? [];

  return (
    <>
      <Card className="rounded-3xl">
        <h2 className="text-[20px] font-medium leading-[100%]">Who it is for</h2>
        {audience.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {audience.map((each) => (
              <li key={each} className="text-body-md leading-6 font-medium text-[rgba(71,71,71,1)]">
                {each}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body-md text-grey-500">The listing doesn’t say who can apply.</p>
        )}
      </Card>

      {careers.length > 0 && (
        <Card className="rounded-3xl">
          <h2 className="text-[20px] font-medium leading-[100%]">Related careers</h2>
          <ul aria-label="Related careers" className="flex flex-wrap gap-2">
            {careers.map((career) => (
              <li key={career.id}>
                <Link
                  to="/careers/$careerId"
                  params={{ careerId: career.id }}
                  className="focus-ring inline-flex rounded-full border border-brand-100 bg-brand-50 px-3 py-2 text-[14px] text-brand-700 hover:bg-brand-100"
                >
                  {career.title}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
