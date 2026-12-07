import clsx from "clsx";
import { Award, BriefcaseBusiness, GraduationCap, Laptop, Users, type LucideIcon } from "lucide-react";
import type { OpportunityStatus, OpportunityType } from "@/features/opportunities/opportunities.type";
import { statusPill, type StatusTone } from "../openings.utils";

const TYPE_ICONS: Record<OpportunityType, LucideIcon> = {
  INTERNSHIP: BriefcaseBusiness,
  JOB: BriefcaseBusiness,
  PROGRAMME: GraduationCap,
  SCHOLARSHIP: Award,
  FELLOWSHIP: Users,
  HACKATHON: Laptop,
};

export function OpeningTypeIcon({ type, className }: { type: OpportunityType; className?: string }) {
  const Icon = TYPE_ICONS[type] ?? BriefcaseBusiness;
  return <Icon aria-hidden className={className} strokeWidth={1.75} />;
}

export const pillBase =
  "inline-flex h-8 w-fit items-center rounded-[8px] px-2.5 font-landing-body text-[14px] leading-none whitespace-nowrap";

const TONES: Record<StatusTone, string> = {
  open: "bg-[#e6faf0] text-[#007739]",
  closing: "bg-[#fff1d7] text-[#8a6500]",
  closed: "bg-grey-50 text-grey-600",
};

export function StatusPill({
  status,
  deadline,
  className,
}: {
  status: OpportunityStatus;
  deadline: string | null;
  className?: string;
}) {
  const { tone, label } = statusPill(status, deadline);
  return <span className={clsx(pillBase, TONES[tone], className)}>{label}</span>;
}
