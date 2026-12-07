import clsx from "clsx";
import { Check, ListFilter, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { landingButtonStyles } from "@/features/landing/landingButton.styles";
import type { CareerListItem } from "@/features/catalog/catalog.types";
import type { OpportunityType } from "@/features/opportunities/opportunities.type";
import { OPENINGS_LIST } from "../openings.copy";
import { OPENING_TYPES, typePlural } from "../openings.utils";

const chipBase =
  "focus-ring inline-flex h-10 cursor-pointer items-center rounded-[8px] border-b-[3px] px-3 font-landing-body text-[15px] font-medium whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none";

// Same shape as Explore's filters. The API filters by career, so that's what the Filter button offers.
export default function OpeningFilters({
  query,
  type,
  career,
  careers,
  onQueryChange,
  onTypeChange,
  onCareerChange,
}: {
  query: string;
  type: OpportunityType | undefined;
  career: string | undefined;
  careers: CareerListItem[];
  onQueryChange: (value: string) => void;
  onTypeChange: (value: OpportunityType | undefined) => void;
  onCareerChange: (value: string | undefined) => void;
}) {
  const careerName = careers.find((c) => c.id === career)?.title;
  const chips: { id: OpportunityType | undefined; label: string }[] = [
    { id: undefined, label: OPENINGS_LIST.all },
    ...OPENING_TYPES.map((id) => ({ id, label: typePlural(id) })),
  ];

  return (
    <div className="mx-auto w-full max-w-[740px]">
      <div className="flex gap-3">
        <form role="search" className="min-w-0 flex-1" onSubmit={(event) => event.preventDefault()}>
          <label className="relative block">
            <span className="sr-only">{OPENINGS_LIST.searchLabel}</span>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-grey-500"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={query}
              maxLength={100}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={OPENINGS_LIST.searchPlaceholder}
              className="h-[62px] w-full rounded-[12px] border border-grey-100 bg-white pr-4 pl-14 font-landing-body text-base text-ink transition-colors outline-none placeholder:text-grey-500 hover:border-grey-200 focus-visible:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/15 motion-reduce:transition-none"
            />
          </label>
        </form>

        <Popover>
          <PopoverTrigger
            className={landingButtonStyles({
              variant: "primary",
              size: "lg",
              className: "h-[62px] shrink-0 px-5 sm:px-6",
            })}
          >
            <ListFilter aria-hidden className="size-5" strokeWidth={1.75} />
            <span className="sr-only sm:not-sr-only">{OPENINGS_LIST.filter}</span>
            {careerName && (
              <span className="grid size-5 place-items-center rounded-full bg-white text-xs font-semibold text-brand-600">
                1<span className="sr-only"> filter applied: {careerName}</span>
              </span>
            )}
          </PopoverTrigger>
          <PopoverContent
            aria-label={OPENINGS_LIST.careerHeading}
            align="end"
            className="w-72 gap-2 rounded-xl p-2 font-landing-body"
          >
            <p className="px-2 pt-1 text-sm font-medium text-grey-500">{OPENINGS_LIST.careerHeading}</p>
            <ul aria-label={OPENINGS_LIST.careerHeading} className="flex max-h-80 flex-col overflow-y-auto">
              {[{ id: undefined, title: OPENINGS_LIST.anyCareer }, ...careers].map((option) => {
                const selected = option.id === career;
                return (
                  <li key={option.id ?? "any"}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onCareerChange(option.id)}
                      className={clsx(
                        "focus-ring flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-[15px]",
                        selected ? "bg-brand-50 text-brand-700" : "text-ink hover:bg-grey-50",
                      )}
                    >
                      {option.title}
                      {selected && <Check aria-hidden className="size-4 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </PopoverContent>
        </Popover>
      </div>

      <div role="group" aria-label={OPENINGS_LIST.typesLabel} className="mt-8 flex flex-wrap justify-center gap-2">
        {chips.map((chip) => {
          const active = chip.id === type;
          return (
            <button
              key={chip.label}
              type="button"
              aria-pressed={active}
              onClick={() => onTypeChange(chip.id)}
              className={clsx(
                chipBase,
                active ? "border-black bg-ink text-white" : "border-grey-150 bg-grey-50 text-grey-600 hover:bg-grey-100",
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
