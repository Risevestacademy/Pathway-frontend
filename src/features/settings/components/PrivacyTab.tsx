import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import SettingsItem from "./SettingsItem";
import SettingsCard from "./SettingsCard";
import { Button, LinkButton } from "@/components/ui/Button";
import Switch from "./Switch";
import DeleteAccountDialog from "./DeleteAccountDialog";
import { DATA_EXPORT_LINK_MAX_DAYS, requestDataExport } from "@/lib/api/account.api";
import { updateAnalyticsEnabled } from "@/lib/api/users.api";
import { getAnalyticsConsent, setAnalyticsConsent } from "@/lib/monitoring/analyticsConsent";
import { useAuthStore } from "@/lib/stores/authStore";
import { isAnalyticsOn, startAnalytics, stopAnalytics } from "../analyticsControl";
import { updateStoredUser } from "../accountSession";

const unavailableStyles = "aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

export default function PrivacyTab({ index }: { index: number }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <>
      <div
        role="tabpanel"
        id={`panel-${index}`}
        aria-labelledby={`tab-${index}`}
        className="flex flex-col gap-4 animate-landing-fade-up fade-in duration-300 ease-out motion-reduce:animate-none"
      >
        <SettingsCard className="p-0">
          <SettingsItem
            isHeader
            heading="Your data"
            desc="We keep only what the product needs. You decide what stays."
          />
          <DataExportItem />
          <AnalyticsItem />
          <SettingsItem
            heading="Privacy policy"
            desc="What we keep, why, and how these controls work."
            border={false}
          >
            <LinkButton to="/privacy" isPrimary={false} className="whitespace-nowrap">
              Read the policy
            </LinkButton>
          </SettingsItem>
        </SettingsCard>

        <SettingsCard className="p-0">
          <SettingsItem isHeader heading="Delete account" />
          <SettingsItem
            heading="Delete my account"
            desc="Permanently removes your profile, pathway and progress. This cannot be undone."
            border={false}
          >
            <Button
              isPrimary={false}
              className="bg-danger-600! border-danger-700! text-white hover:bg-danger-700 hover:border-danger-700 whitespace-nowrap"
              onClick={() => setDeleteOpen(true)}
            >
              Delete account
            </Button>
          </SettingsItem>
        </SettingsCard>
      </div>
      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </>
  );
}

function DataExportItem() {
  const email = useAuthStore((state) => state.user?.email);
  const exportData = useMutation({ mutationFn: requestDataExport });
  // One export a day: once asked, the button stays done for this visit.
  const unavailable = exportData.isPending || exportData.isSuccess;

  return (
    <SettingsItem
      heading="Download my data"
      desc="We email you a link to a file with your profile, pathway and progress."
      note={
        <>
          {/* Always on the page, so screen readers announce what's put in it. */}
          <p role="status" className="px-6 pb-4 text-sm text-grey-600 empty:p-0">
            {exportData.isSuccess &&
              `We’re preparing your data. When it’s ready we’ll email a download link to ${email ?? "your account email"}. The link works once and expires within ${DATA_EXPORT_LINK_MAX_DAYS} days.`}
          </p>
          {exportData.isError && (
            <p role="alert" className="px-6 pb-4 text-sm text-danger-600">
              {exportData.error.message}
            </p>
          )}
        </>
      }
    >
      <Button
        isPrimary={false}
        className={`whitespace-nowrap ${unavailableStyles}`}
        aria-disabled={unavailable || undefined}
        onClick={() => {
          if (!unavailable) exportData.mutate();
        }}
      >
        {exportData.isPending ? "Requesting" : exportData.isSuccess ? "Requested" : "Email me a copy"}
      </Button>
    </SettingsItem>
  );
}

function AnalyticsItem() {
  const accountEnabled = useAuthStore((state) => state.user?.analyticsEnabled);
  const [consent, setConsent] = useState(getAnalyticsConsent);
  const on = isAnalyticsOn(consent, accountEnabled);

  const save = useMutation({
    mutationFn: updateAnalyticsEnabled,
    onSuccess: (_data, enabled) => {
      // The same steps as AnalyticsNotice: this browser's choice, then analytics itself.
      const wasRunning = consent === "accepted";
      const next = enabled ? "accepted" : "declined";
      setAnalyticsConsent(next);
      setConsent(next);
      updateStoredUser({ analyticsEnabled: enabled });
      if (enabled) void startAnalytics();
      else if (wasRunning) void stopAnalytics();
    },
  });
  // Shows the new position while it saves; a failure puts it back.
  const checked = save.isPending ? save.variables : on;

  return (
    <SettingsItem
      heading="Usage analytics"
      desc="Counts which pages you open and buttons you use, without your name or anything you type."
      note={
        save.isError && (
          <p role="alert" className="px-6 pb-4 text-sm text-danger-600">
            We couldn’t save this setting. Please try again.
          </p>
        )
      }
    >
      <div className="flex items-center gap-2">
        <span aria-hidden className="text-sm font-medium text-muted-foreground">
          {checked ? "On" : "Off"}
        </span>
        <Switch
          name="Usage analytics"
          checked={checked}
          updating={save.isPending}
          onChange={() => {
            if (!save.isPending) save.mutate(!on);
          }}
        />
      </div>
    </SettingsItem>
  );
}
