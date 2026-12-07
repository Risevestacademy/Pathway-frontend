import clsx from "clsx";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { hashScrollOptions } from "@/features/landing/landing.utils";
import { OPENINGS_LIST } from "../openings.copy";

// The landing secondary button's shape. Its own classes rather than landingButtonStyles, whose
// colours a className can't reliably override (clsx joins them; it doesn't merge).
const boxBase =
  "focus-ring inline-flex h-[50px] w-[54px] items-center justify-center rounded-[14px] border-b-4 border-grey-150 bg-white font-landing-body text-base font-medium leading-none ring-1 ring-inset transition-[transform,background-color] duration-150 motion-reduce:transition-none";
const box = {
  link: clsx(boxBase, "cursor-pointer text-grey-500 ring-grey-100 hover:bg-grey-50 active:translate-y-[2px] active:border-b-2"),
  current: clsx(boxBase, "text-ink ring-grey-300"),
  disabled: clsx(boxBase, "cursor-not-allowed text-grey-300 ring-grey-100"),
};

/**
 * The API sends a page of results but no total, so the pager knows the pages before this one and
 * whether there's a next (the page fetches it ahead), but not how many there are in all.
 */
export default function OpeningsPager({ page, hasNext }: { page: number; hasNext: boolean }) {
  if (page === 1 && !hasNext) return null;

  const pages = [page - 1, page, hasNext ? page + 1 : 0].filter((n) => n >= 1);

  return (
    <nav aria-label={OPENINGS_LIST.pagination}>
      <ul className="flex items-center gap-2">
        <li>
          <PageLink page={page - 1} disabled={page === 1} label={OPENINGS_LIST.previous}>
            <ChevronLeft aria-hidden className="size-5" />
          </PageLink>
        </li>
        {pages.map((n) => (
          <li key={n}>
            <PageLink page={n} current={n === page} label={OPENINGS_LIST.page(n)}>
              {n}
            </PageLink>
          </li>
        ))}
        <li>
          <PageLink page={page + 1} disabled={!hasNext} label={OPENINGS_LIST.next}>
            <ChevronRight aria-hidden className="size-5" />
          </PageLink>
        </li>
      </ul>
    </nav>
  );
}

function PageLink({
  page,
  current = false,
  disabled = false,
  label,
  children,
}: {
  page: number;
  current?: boolean;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span aria-disabled="true" role="link" aria-label={label} className={box.disabled}>
        {children}
      </span>
    );
  }

  return (
    <Link
      to="/openings"
      search={(prev) => ({ ...prev, page: page === 1 ? undefined : page })}
      hash={OPENINGS_LIST.anchor}
      hashScrollIntoView={hashScrollOptions()}
      aria-label={label}
      aria-current={current ? "page" : undefined}
      className={current ? box.current : box.link}
    >
      {children}
    </Link>
  );
}
