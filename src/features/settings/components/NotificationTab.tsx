import SettingsCard from "./SettingsCard";
import { cn } from "cn";
import Switch from "./Switch";
import {
  useNotificationPreference,
  useUpdatePreference,
  useClearMutationErrors,
} from "../hooks/useNotification";
import type { NotificationId } from "../settings.types";
import { useMutationState } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import type { UpdatePreferenceParams } from "../settings.types";

interface NotificationItem {
  id: NotificationId;
  heading: string;
  desc: string;
  disabled?: boolean;
}

const NotificationsItems: NotificationItem[] = [
  {
    id: "ROADMAP_UPDATES",
    heading: "Roadmap updates",
    desc: "When a step or resource in our pathway changes.",
  },
  {
    id: "NEW_OPENINGS",
    heading: "New openings",
    desc: "Opportunities that match your saved careers or current pathway.",
  },
  {
    id: "FEEDBACK_REPLIES",
    heading: "Replies to your feedback",
    desc: "When our team answers something you reported.",
  },
  {
    id: "RESOURCE_LINK_PROBLEMS",
    heading: "Resource link problems",
    desc: "When a link in your pathway is withdrawn or replaced.",
  },
  {
    id: "LEARNING_REMINDERS",
    heading: "Learning reminders",
    desc: "A nudge when you have not marked a step in a while.",
  },
  {
    id: "STREAK_NUDGES",
    heading: "Streak nudges",
    desc: "A reminder when your streak is about to end.",
  },
];

export default function NotificationTab({ index }: { index: number }) {
  const {
    data: preferences,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useNotificationPreference();
  const updatePreference = useUpdatePreference();
  const pendingMutations = useMutationState({
    filters: {
      mutationKey: queryKeys.settings.notificationPreferences.update,
      status: "pending",
    },
    select: (mutation) => mutation.state.variables as UpdatePreferenceParams,
  });
  const mutationsError = useMutationState({
    filters: {
      mutationKey: queryKeys.settings.notificationPreferences.update,
      status: "error",
    },
    select: (mutation) => mutation.state.variables as UpdatePreferenceParams,
  });
  const isMutationsError = mutationsError.length > 0;
  const clearErrors = useClearMutationErrors();

  const togglePreference = (
    id: NotificationId,
    channel: "inAppEnabled" | "emailEnabled",
    currentValue: boolean,
  ) => {
    clearErrors();
    updatePreference.mutate({ id, channel, enabled: !currentValue });
  };

  return (
    <div
      role="tabpanel"
      id={`panel-${index}`}
      aria-labelledby={`tab-${index}`}
      className="flex flex-col gap-4"
    >
      {(isError || !preferences) && (
        <div className="flex gap-1">
          <p role="alert" className="text-danger-600 text-sm">
            We couldn't fetch your notification preference, please check your
            network and try again.
          </p>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-sm text-primary hover:text-primary/80 disabled:text-muted-foreground"
          >
            {isFetching ? "Retrying..." : "Retry"}
          </button>
        </div>
      )}
      {isMutationsError && (
        <p role="alert" className="text-danger-600 text-sm">
          We couldn't update some of your changes, they have been rolled back.
          Please check your network and try again.
        </p>
      )}
      <p className="p-4.5 rounded-lg bg-grey-50 text-[14px]">
        Changes save as you make them. We will still email you about account
        security, such as a password change.
      </p>

      <SettingsCard
        aria-labelledby="notification-heading"
        className="animate-landing-fade-up fade-in duration-300 ease-out motion-reduce:animate-none p-0"
      >
        <h2
          id="notification-heading"
          className="py-5 px-6 font-medium text-[18px] leading-[100%] border-b border-border"
        >
          What we tell you
        </h2>

        <table className="w-full">
          <caption className="sr-only">
            Manage your notification preferences
          </caption>

          <thead>
            <tr>
              <th scope="col" className="sr-only">
                Notification type
              </th>
              <th
                scope="col"
                className="py-4 px-6 font-medium text-[14px] leading-[100%] bg-grey-50/60 text-muted-foreground"
              >
                In-app
              </th>
              <th
                scope="col"
                className="py-4 px-6 font-medium text-[14px] leading-[100%] bg-grey-50/60 text-muted-foreground"
              >
                Email
              </th>
            </tr>
          </thead>

          {NotificationsItems.map((each, idx) => (
            <tbody key={idx}>
              <tr
                className={cn(
                  idx !== NotificationsItems.length - 1 &&
                    "border-b border-border",
                )}
              >
                <th scope="row" className="flex flex-col gap-1 py-4 px-6">
                  <h3 className="font-medium text-start text-body-md md:text-[18px] leading-[100%]">
                    {each.heading}
                  </h3>
                  <p className="text-[12px] md:text-sm font-medium text-start text-muted-foreground">
                    {each.desc}
                  </p>
                </th>

                <td className="py-2 px-3 sm:py-4 sm:px-6 text-center">
                  {preferences ? (
                    <Switch
                      key={each.id}
                      name={`${each.heading} - In-app`}
                      onChange={() => {
                        if (
                          pendingMutations.some(
                            (mutation) =>
                              mutation.id === each.id &&
                              mutation.channel === "inAppEnabled",
                          )
                        ) {
                          return;
                        }
                        togglePreference(
                          each.id,
                          "inAppEnabled",
                          preferences[each.id].inAppEnabled,
                        );
                      }}
                      checked={preferences[each.id].inAppEnabled}
                      isPending={isPending}
                      disabled={each.disabled}
                      updating={pendingMutations.some(
                        (mutation) =>
                          mutation.id === each.id &&
                          mutation.channel === "inAppEnabled",
                      )}
                    />
                  ) : (
                    <Switch
                      key={each.id}
                      name={`${each.heading} - In-app`}
                      isPending={isPending || !preferences}
                      checked
                      disabled
                    />
                  )}
                </td>

                <td className="py-2 px-3 sm:py-4 sm:px-6 text-center">
                  {preferences ? (
                    <Switch
                      key={each.id}
                      name={`${each.heading} - Email`}
                      onChange={() => {
                        if (
                          pendingMutations.some(
                            (mutation) =>
                              mutation.id === each.id &&
                              mutation.channel === "emailEnabled",
                          )
                        ) {
                          return;
                        }
                        togglePreference(
                          each.id,
                          "emailEnabled",
                          preferences[each.id].emailEnabled,
                        );
                      }}
                      checked={preferences[each.id].emailEnabled}
                      isPending={isPending}
                      disabled={each.disabled}
                      updating={pendingMutations.some(
                        (mutation) =>
                          mutation.id === each.id &&
                          mutation.channel === "emailEnabled",
                      )}
                    />
                  ) : (
                    <Switch
                      key={each.id}
                      name={`${each.heading} - Email`}
                      isPending={isPending || !preferences}
                      checked
                      disabled
                    />
                  )}
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </SettingsCard>
    </div>
  );
}
