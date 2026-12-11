import { Button } from "@/components/ui/Button";
import type { OpportunitySummary } from "../opportunities.type";
import OpportunityCard from "./OpportunityCard";
import briefcaseIcon from "@/assets/icons/briefcase-icon.svg";
import { useGetNotified } from "@/features/opportunities/hooks/useNotify";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useNavigate } from "@tanstack/react-router";

export default function Opportunities({
  opportunities,
  isPlaceholderData,
  isSaved,
}: {
  opportunities: OpportunitySummary[];
  isPlaceholderData: boolean;
  isSaved: boolean;
}) {
  const getNotified = useGetNotified();
  const navigate = useNavigate({ from: "/opportunities/" });

  return (
    <section
      className={isPlaceholderData ? "pointer-events-none opacity-60" : ""}
    >
      {opportunities.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {opportunities.map((each) => (
            <OpportunityCard key={each.id} opportunity={each} />
          ))}
        </div>
      ) : (
        <div className="py-15 px-8 flex items-center justify-center rounded-3xl border border-grey-100">
          <div className="max-w-max text-center flex flex-col gap-6">
            <div className="flex flex-col gap-3 items-center">
              <img
                src={briefcaseIcon}
                alt=""
                draggable={false}
                aria-hidden
                className="pointer-events-none w-20 h-20"
              />
              <h2 className="font-display text-[24px] font-medium leading-6">
                {isSaved
                  ? "You haven't saved any opportunity yet."
                  : "No opportunities match your selection."}
              </h2>
              <p className="text-grey-600 max-w-97.25">
                {isSaved
                  ? "Save opportunities to view them here."
                  : "We add listings as employers confirm them. Finish a few more topics and we will show roles that fit."}
              </p>
            </div>
            {isSaved ? (
              <Button
                className="w-full"
                onClick={() => {
                  navigate({
                    search: (prev) => ({ ...prev, t: undefined }),
                    replace: true,
                    resetScroll: false,
                  });
                }}
              >
                View all opportunities
              </Button>
            ) : (
              <div className="flex flex-col gap-1">
                <Button
                  className="w-full"
                  onClick={() => getNotified.mutate()}
                  disabled={getNotified.isPending || getNotified.isSuccess}
                >
                  {getNotified.isPending ? (
                    <>
                      Updating preference...{" "}
                      <LoadingSpinner className="size-4" />
                    </>
                  ) : getNotified.isSuccess ? (
                    "Preference updated successfully!"
                  ) : (
                    "Get notified of new roles"
                  )}
                </Button>
                {getNotified.isError && (
                  <p role="alert" className="text-danger-600 text-sm mt-2">
                    Something went wrong. Please try again.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
