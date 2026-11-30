export const FRONTEND = "11111111-1111-4111-8111-111111111111";
export const DATA = "22222222-2222-4222-8222-222222222222";
export const DESIGN = "33333333-3333-4333-8333-333333333333";

/** GET /careers/{id}, as the public API returns it. */
function detail({
  title,
  description,
  roleSummary = "",
  exampleActivities = [],
  skills,
  projection,
  topicCount,
}: {
  title: string;
  description: string;
  roleSummary?: string;
  exampleActivities?: string[];
  skills: { id: string; name: string }[];
  projection: ReturnType<typeof outlook> | [];
  topicCount: number;
}) {
  return {
    overview: {
      title,
      description,
      roleSummary,
      exampleActivities,
      imageUrl: null,
      skills: skills.map((skill) => ({ ...skill, importance: "REQUIRED" })),
      topicCount,
      resourceCount: 0,
    },
    projection,
    requirements: { courses: [], certifications: [] },
  };
}

function outlook(median: string, growth: string, demand: string) {
  const common = {
    sourceId: "src-bls",
    period: "2024",
    percentile25: null,
    percentile75: null,
    experienceLevel: null,
    baseYear: null,
    baseValue: null,
    projectedYear: null,
    projectedValue: null,
  };
  return [
    {
      ...common,
      id: "o1",
      type: "SALARY",
      geography: "United States",
      median,
      currency: "USD",
      payPeriod: "year",
      grossOrNet: "GROSS",
      growthPercent: null,
      demandLevel: null,
    },
    {
      ...common,
      id: "o2",
      type: "EMPLOYMENT_GROWTH",
      geography: "United States",
      median: null,
      currency: null,
      payPeriod: null,
      grossOrNet: null,
      growthPercent: growth,
      demandLevel: demand,
    },
  ];
}

const cards = [
  { id: FRONTEND, slug: "frontend-developer", title: "Frontend Developer", description: "Builds what people see." },
  { id: DATA, slug: "data-analyst", title: "Data Analyst", description: "Finds answers in data." },
  { id: DESIGN, slug: "product-designer", title: "Product Designer", description: "Shapes how products feel." },
];

export const details = {
  [FRONTEND]: detail({
    ...cards[0],
    roleSummary: "Turns designs into interfaces.",
    exampleActivities: ["Build components"],
    skills: [
      { id: "s1", name: "JavaScript" },
      { id: "s2", name: "Git" },
      { id: "s3", name: "CSS" },
    ],
    projection: outlook("92750", "8", "HIGH"),
    topicCount: 12,
  }),
  [DATA]: detail({
    ...cards[1],
    roleSummary: "Turns numbers into decisions.",
    skills: [
      { id: "s4", name: "SQL" },
      { id: "s5", name: "git" },
    ],
    projection: outlook("78000", "11", "MEDIUM"),
    topicCount: 0,
  }),
  [DESIGN]: detail({
    ...cards[2],
    skills: [{ id: "s6", name: "Figma" }],
    projection: [],
    topicCount: 0,
  }),
};

export function detailFor(id: string) {
  return details[id as keyof typeof details];
}

/** GET /careers items, as the public API returns them. */
export const list = cards.map((card) => ({
  ...card,
  iconKey: null,
  targetLevels: ["STUDENT"],
  topicCount: detailFor(card.id).overview.topicCount,
  resourceCount: 0,
}));

export const pathways: Record<string, unknown> = {
  [FRONTEND]: {
    pathway: {
      id: "p1",
      careerId: FRONTEND,
      title: "Frontend",
      description: "",
      steps: [
        { id: "st2", order: 2, title: "CSS basics", resources: [] },
        { id: "st1", order: 1, title: "How the web works", resources: [] },
      ],
    },
  },
};

type FixtureOutlook = {
  type: string;
  geography: string;
  period: string;
  experienceLevel: string | null;
  median: string | null;
  currency: string | null;
  payPeriod: string | null;
  grossOrNet: string | null;
  demandLevel: string | null;
};

/** GET /careers/compare?ids=a,b, built from the same careers as GET /careers/{id}. */
export function comparisonFor(firstId: string, secondId: string) {
  const careerOf = (id: string) => {
    const detail = details[id as keyof typeof details];
    const rows = (detail?.projection ?? []) as FixtureOutlook[];
    const salary = rows.find((row) => row.type === "SALARY");
    const demand = rows.find((row) => row.type === "DEMAND");
    return {
      id,
      title: detail?.overview.title ?? "",
      salary: salary
        ? {
            geography: salary.geography,
            period: salary.period,
            experienceLevel: salary.experienceLevel,
            median: salary.median,
            currency: salary.currency,
            payPeriod: salary.payPeriod,
            grossOrNet: salary.grossOrNet,
            source: { name: "Bureau of Labor Statistics", url: "https://www.bls.gov/ooh/" },
          }
        : null,
      demand: demand
        ? {
            geography: demand.geography,
            period: demand.period,
            demandLevel: demand.demandLevel,
            source: { name: "Bureau of Labor Statistics", url: null },
          }
        : null,
    };
  };
  const [a, b] = [careerOf(firstId), careerOf(secondId)];
  const verdict = (x: Record<string, unknown> | null, y: Record<string, unknown> | null, fields: string[]) => {
    if (!x || !y) return { comparable: false, reasons: ["MISSING_VALUE"] };
    const reasons = fields.filter((field) => x[field] !== y[field]).map((field) =>
      ({ geography: "GEOGRAPHY", period: "PERIOD", currency: "CURRENCY", payPeriod: "PAY_PERIOD" })[field],
    );
    return { comparable: reasons.length === 0, reasons };
  };
  return {
    careers: [a, b],
    outlook: {
      salary: verdict(a.salary, b.salary, ["geography", "period", "currency", "payPeriod"]),
      demand: verdict(a.demand, b.demand, ["geography", "period"]),
    },
  };
}
