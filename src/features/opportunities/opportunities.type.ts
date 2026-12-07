export type WorkMode = "Onsite" | "Hybrid" | "Remote";

export type DeliveryMode = "In-Person" | "Online" | "Hybrid";

export interface Requirement {
  name: string;
  level: "high" | "medium" | "low";
}

export interface Opportunity2 {
  id: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  organisation: string;
  location: string;
  workMode?: WorkMode;
  deliveryMode?: DeliveryMode;
  category: string;
  pricing?: "Free" | "Paid";
  description: string;
  customMessage: string;
  status: "Open" | "Closed";
  deadline?: string;
  duration?: string;
  whatToDo: string[];
  whoIsItFor: string[];
  howItFits: {
    desc: string;
    tags: string[];
  };
  requirements: Requirement[];
  applyLink?: string;
}

export interface Career {
  id: string;
  title: string;
}

export interface Skills {
  id: string;
  name: string;
}

export interface Opportunity {
  id: string;
  title: string;
  type: OpportunityType;
  organisation: string;
  location: string;
  description: string;
  status: OpportunityStatus;
  responsibilities: string[];
  /** Who it is for: the eligibility the PRD asks listings to show. */
  audience: string[];
  pay: string | null;
  duration: string | null;
  startDate: string | null;
  /** Null when the deadline isn't announced. */
  deadline: string | null;
  applyUrl: string;
  careers: Career[];
  skills: Skills[];
  isSaved: boolean;
}

/** As the backend derives it from the deadline. */
export type OpportunityStatus = "OPEN" | "CLOSING_SOON" | "CLOSED" | "ROLLING";

export const OpportunityTypeConst = [
  "INTERNSHIP",
  "JOB",
  "FELLOWSHIP",
  "HACKATHON",
  "SCHOLARSHIP",
  "PROGRAMME",
] as const;

export type OpportunityType = (typeof OpportunityTypeConst)[number];

export interface FetchOpportunitiesParams {
  type?: OpportunityType;
  careerId?: string;
  excludeId?: string;
  search?: string;
  page?: number;
  limit?: number;
  saved?: boolean;
}

export interface OpportunitySummary {
  id: string;
  title: string;
  type: OpportunityType;
  organisation: string;
  location: string;
  status: OpportunityStatus;
  /** Null when the deadline isn't announced. */
  deadline: string | null;
  summary: string;
  workMode?: string;
  deliveryMode?: string;
  customMessage?: string;
  /** The careers the listing is linked to, for the card tags. Older responses leave it out. */
  careers?: Career[];
}
