import { ExternalLink } from "lucide-react";
import { Card } from "./OpportunityPage";
import { Button } from "@/components/ui/Button";
import type { Opportunity } from "../opportunities.type";
import { formatDate } from "../opportunities.util";
import { ListingFacts } from "./ListingFacts";
import { ReportListingLink } from "./ReportListingLink";
import { cn } from "cn";
import { useGetNotified } from "../hooks/useNotify";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

export default function ApplicationClosed({
  opportunity,
}: {
  opportunity: Opportunity;
}) {
  const requirement = opportunity.responsibilities;
  const deadline = formatDate(opportunity.deadline);
  const getNotified = useGetNotified();

  return (
    <div className="flex flex-col gap-6">
      <div className="min-h-38.25 rounded-2xl p-6 flex flex-wrap gap-3.5 bg-[rgba(245,235,235,1)]">
        <span
          aria-hidden
          className="w-7 h-7 flex items-center justify-center rounded-full bg-danger-700 font-semibold leading-5 text-white"
        >
          !
        </span>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <p className="font-medium text-body-md leading-5 tracking-tight">
              Application closed{deadline ? ` on ${deadline}.` : "."}
            </p>
            <p className="font-normal text-body-md tracking-tight leading-5">
              We kept this page so you can see its requirements. We will add
              similar roles when they open.
            </p>
            {/* The source listing, so it can be checked (PRD FR-12). */}
            <a
              href={opportunity.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring mt-1 inline-flex w-fit items-center gap-1.5 rounded text-body-md font-medium text-brand-600 underline underline-offset-2"
            >
              View the original listing
              <ExternalLink className="size-4" aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex gap-3 flex-wrap">
              <Button disabled>See similar roles</Button>
              <Button
                isPrimary={false}
                onClick={() => getNotified.mutate()}
                disabled={getNotified.isPending || getNotified.isSuccess}
              >
                {getNotified.isPending ? (
                  <>
                    Updating preference... <LoadingSpinner className="size-4" />
                  </>
                ) : getNotified.isSuccess ? (
                  "Preference updated successfully!"
                ) : (
                  "Get notified of new roles"
                )}
              </Button>
            </div>
            {getNotified.isError && (
              <p role="alert" className="text-danger-600 text-sm mt-2">
                Something went wrong. Please try again.
              </p>
            )}
          </div>
        </div>
      </div>

      <Card className="rounded-3xl">
        <h2 className="text-[20px] font-medium leading-[100%]">Requirements</h2>

        <Card className="rounded-[16px] p-0">
          <ul>
            {requirement.map((value, idx) => (
              <li
                key={idx}
                className={cn(
                  idx != requirement.length - 1 && "border-b border-grey-100",
                )}
              >
                <div className="flex flex-col gap-1.5 px-6 py-3.5">
                  <p className="font-medium text-body-md tracking-tight leading-5">
                    {value}
                  </p>
                  {/* <p className="font-medium text-[14px] text-grey-600">
                    {value.level}
                  </p> */}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </Card>

      <ListingFacts opportunity={opportunity} />
      <ReportListingLink opportunity={opportunity} />
    </div>
  );
}
