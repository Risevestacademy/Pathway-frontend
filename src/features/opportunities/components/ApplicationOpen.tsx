import { Card } from "./OpportunityPage";
import type { Opportunity } from "../opportunities.type";
import { Button } from "@/components/ui/Button";
import { Bookmark, ExternalLink } from "lucide-react";
import { deadlineLabel, getDaysLeft, formatDate } from "../opportunities.util";
import { ListingFacts } from "./ListingFacts";
import { ReportListingLink } from "./ReportListingLink";
import { cn } from "cn";
import { analytics } from "@/lib/monitoring/events";
import { useSaveOpportunity, useRemoveOpportunity } from "../hooks/useSave";
import { useState } from "react";

export default function ApplicationOpen({
  opportunity,
}: {
  opportunity: Opportunity;
}) {
  const [saved, setSaved] = useState<boolean>(!!opportunity.isSaved); // isSaved can be undefined in the response data
  let daysLeft;
  console.log("opportunity", opportunity, " Saved is: ", saved);

  if (opportunity.deadline) daysLeft = getDaysLeft(opportunity.deadline);

  const saveOpportunity = useSaveOpportunity(() => setSaved(true));
  const removeOpportunity = useRemoveOpportunity(() => setSaved(false));

  const handleSave = async () => {
    if (saved) {
      removeOpportunity.mutate(opportunity.id);
    } else {
      saveOpportunity.mutate(opportunity.id);
    }
  };

  const trackApplyClick = () => {
    analytics.trackFeature.applyClicked(
      opportunity.id,
      opportunity.title,
      opportunity.organisation,
    );
  };

  return (
    <div className="flex flex-col gap-10 lg:flex-row">
      <div className="flex-1 flex flex-col gap-4">
        <Card className="rounded-3xl">
          <h2 className="text-[20px] font-medium leading-[100%]">
            What you will do
          </h2>
          <Card className="rounded-[16px]">
            <ul className="flex flex-col gap-3">
              {opportunity.responsibilities.map((each, idx) => (
                <ListItem key={idx} text={each} idx={idx} />
              ))}
            </ul>
          </Card>
        </Card>

        <ListingFacts opportunity={opportunity} />

        <Card className="rounded-3xl">
          <h2 className="text-[20px] font-medium leading-[100%]">
            Pay and dates
          </h2>
          <Card className="rounded-[16px] gap-2.5">
            <p className="font-medium text-body-md leading-[100%] text-[rgba(71,71,71,1)]">
              {opportunity.pay || "Pay not given"}
            </p>
            <p className="font-normal leading-[100%] text-grey-600">
              Start: {formatDate(opportunity.startDate) ?? "not given"}
            </p>
            <p className="font-normal leading-[100%] text-grey-600">
              {deadlineLabel(opportunity.deadline)}
            </p>
          </Card>
        </Card>

        <ReportListingLink opportunity={opportunity} />
      </div>

      <aside className=" lg:max-w-87.5 xl:max-w-112.5 flex flex-col gap-4">
        <Card className="border-brand-200 bg-brand-100 p-8 flex flex-col gap-5 rounded-3xl">
          <h2 className="font-semibold text-[28px] leading-[100%] tracking-tight">
            Skills
          </h2>
          {/* <p className="text-[16px] leading-[24px]">
            {opportunity.howItFits.desc}
          </p> */}
          <p className="flex gap-2 flex-wrap">
            {opportunity.skills.map((each, idx) => (
              <span
                className="px-3 py-2 border rounded-full bg-white border-brand-100 text-grey-500 text-[14px] font-normal"
                key={idx}
              >
                {each.name}
              </span>
            ))}
          </p>

          <a
            href={opportunity.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackApplyClick}
            onAuxClick={(event) => {
              if (event.button === 1) trackApplyClick();
            }}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-[16px]",
              "cursor-pointer font-sans leading-5 font-semibold",
              "transition-[transform,background-color,opacity] duration-150 motion-reduce:transition-none",
              "focus-ring focus-visible:ring-offset-2",
              "not-disabled:active:translate-y-0.5 not-disabled:active:border-b-2",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "px-4 py-2 text-sm",
              "border-b-4 border-brand-700 bg-brand-600 text-white not-disabled:hover:bg-[color-mix(in_oklab,var(--color-brand-600),var(--color-brand-700)_25%)]",
            )}
          >
            <span>Apply</span>
            <ExternalLink className="size-4" aria-hidden />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>

          <p className="text-grey-600 text-center">
            {deadlineLabel(opportunity.deadline)}
            {daysLeft !== undefined && daysLeft > 0 && (
              <>
                {" "}
                · {daysLeft} {daysLeft > 1 ? "days" : "day"} left
              </>
            )}
          </p>
        </Card>

        <Button
          isPrimary={false}
          onClick={handleSave}
          disabled={saveOpportunity.isPending || removeOpportunity.isPending}
          className="flex gap-2 text-body-md leading-5 text-grey-500"
        >
          {" "}
          <Bookmark
            className={cn(
              "w-4 h-4 stroke-grey-300",
              saved && "stroke-brand-500 fill-brand-500",
            )}
          />{" "}
          {removeOpportunity.isPending ? (
            <span>Removing...</span>
          ) : saved ? (
            <span>Saved</span>
          ) : saveOpportunity.isPending ? (
            <span>Saving...</span>
          ) : (
            <span>Save for later</span>
          )}
        </Button>
        {saveOpportunity.isError && (
          <p className="text-[14px] text-danger-600 text-center">
            Error saving opportunity, try again later.
          </p>
        )}
        {removeOpportunity.isError && (
          <p className="text-[14px] text-danger-600 text-center">
            Error removing opportunity, try again later.
          </p>
        )}
        {(saveOpportunity.isPaused || removeOpportunity.isPaused) && (
          <p className="text-[14px] text-warning-600 text-center">
            waiting for internet connection...
          </p>
        )}
      </aside>
    </div>
  );
}

function ListItem({ text, idx }: { text: string; idx: number }) {
  return (
    <li className="flex items-center gap-3">
      <span className="rounded-md border p-2 w-7 h-7 border-brand-200 bg-brand-100 leading-[100%] text-center flex justify-center items-center text-brand-500">
        {idx + 1}
      </span>
      <p className="text-body-md leading-6 font-medium text-[rgba(71,71,71,1)]">
        {text}
      </p>
    </li>
  );
}
