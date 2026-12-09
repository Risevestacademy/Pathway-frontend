import type { OpportunitySummary } from "../opportunities.type";
import { Tag } from "@/components/ui/Tag";
import { LinkButton } from "@/components/ui/Button";
import { ArrowRight } from "lucide-react";
import { deadlineLabel, getDaysLeft } from "../opportunities.util";
import OpportunityIcon from "./OpportunityIcon";
import { cn } from "cn";

export default function OpportunityCard({
  opportunity,
}: {
  opportunity: OpportunitySummary;
}) {
  const subtitles = [
    opportunity.organisation,
    opportunity.location,
    opportunity.workMode,
    opportunity.deliveryMode,
  ].filter(Boolean);

  let daysLeft;

  if (opportunity.deadline) daysLeft = getDaysLeft(opportunity.deadline);

  return (
    <div className="h-full rounded-2xl border p-6 border-grey-100 shadow-card transition-shadow hover:shadow-raised">
      <div className="h-full flex flex-col gap-4">
        <div className="flex justify-between pb-3">
          <div className="w-10 h-10 flex justify-center items-center border-[0.36px] rounded-[10px] p-2">
            <OpportunityIcon
              type={opportunity.type}
              className="stroke-grey-500 w-5 h-5"
            />
          </div>

          {opportunity.status === "CLOSED" ? (
            <Tag tone="neutral">Closed</Tag>
          ) : daysLeft && daysLeft < 10 ? (
            <Tag tone="warning">{`Closes in ${daysLeft} ${daysLeft > 1 ? "days" : "day"}`}</Tag>
          ) : (
            <Tag tone="success">Open</Tag>
          )}
        </div>

        <div>
          <p className="pb-2 text-grey-500 text-[12px] tracking-tight">
            {opportunity.type}
          </p>
          <h2 className="pb-1 text-[18px] font-medium leading-[120%] tracking-tight">
            {opportunity.title}
          </h2>
          <p className="text-[14px] font-normal leading-[120%] text-grey-500">
            {subtitles.length > 0 &&
              subtitles.map((each, idx) => (idx === 0 ? each : ` · ${each}`))}
          </p>
        </div>
        <p className="leading-5 tracking-tight text-grey-500">
          {opportunity.summary}
        </p>
        {/* The careers it relates to (PRD FR-12). */}
        {opportunity.careers && opportunity.careers.length > 0 && (
          <ul aria-label="Related careers" className="flex flex-wrap gap-1.5">
            {opportunity.careers.map((career) => (
              <li
                key={career.id}
                className="rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-[12px] leading-4 text-brand-700"
              >
                {career.title}
              </li>
            ))}
          </ul>
        )}
        {/* The date, or that it isn't announced, not only "Open" (PRD FR-12). */}
        <p className="text-[14px] leading-5 text-grey-500">
          {deadlineLabel(opportunity.deadline, opportunity.status === "CLOSED")}
        </p>

        <div className="mt-auto flex flex-col gap-4">
          <div className="h-px bg-grey-100" />
          <div
            className={cn(
              "flex justify-between items-center",
              !opportunity.customMessage && "justify-end ",
            )}
          >
            {opportunity.customMessage && (
              <p className="text-grey-500 font-medium text-[12px] leading-5">
                {opportunity.customMessage}
              </p>
            )}

            <LinkButton
              to="/opportunities/$opportunitiesId"
              params={{ opportunitiesId: opportunity.id }}
              aria-label={`View ${opportunity.title}`}
              className="p-2"
            >
              <ArrowRight />
            </LinkButton>
          </div>
        </div>
      </div>
    </div>
  );
}
