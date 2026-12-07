import { Link } from "@tanstack/react-router";
import clsx from "clsx";

export type CareerTab = "overview" | "projection";

const TABS: { id: CareerTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "projection", label: "Career projection" },
];

export default function CareerTabs({ careerId, current }: { careerId: string; current: CareerTab }) {
  return (
    <nav aria-label="Career sections" className="mt-6">
      <ul className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <li key={tab.id}>
            <Link
              to="/careers/$careerId"
              params={{ careerId }}
              search={tab.id === "overview" ? {} : { tab: tab.id }}
              replace
              resetScroll={false}
              activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
              aria-current={current === tab.id ? "page" : undefined}
              className={clsx(
                "focus-ring inline-flex h-10 items-center rounded-lg border px-3 text-base font-medium",
                current === tab.id
                  ? "border-transparent bg-brand-100 text-brand-700"
                  : "border-grey-100 text-grey-600 hover:bg-grey-50",
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
