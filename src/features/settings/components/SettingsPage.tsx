import { PageHeading } from "@/features/skillCheck/components/PageHeading";
import SettingsCard from "./SettingsCard";
import { cn } from "cn";
import { useRef, useState, type KeyboardEvent } from "react";
import AccountTab from "./AccountTab";
import NotificationTab from "./NotificationTab";
import PrivacyTab from "./PrivacyTab";
import { usePageTitle } from "@/lib/a11y/usePageTitle";

const TABS = ["Account", "Notifications", "Privacy and data"];

export default function SettingsPage() {
  usePageTitle("Settings");
  const [activeTab, setActiveTab] = useState("Account");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // The tab pattern: one Tab stop for the whole list, arrow keys move between tabs.
  const moveBetweenTabs = (event: KeyboardEvent, idx: number) => {
    const last = TABS.length - 1;
    const target =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? (idx + 1) % TABS.length
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? (idx - 1 + TABS.length) % TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (target === null) return;
    event.preventDefault();
    setActiveTab(TABS[target]);
    tabRefs.current[target]?.focus();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="Settings"
        description="Manage your account and your data."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start">
        <SettingsCard
          aria-label="Settings sections"
          role="tablist"
          aria-orientation="vertical"
          className={"lg:sticky lg:top-32.25 flex flex-col gap-1"}
        >
          {TABS.map((tab, idx) => (
            <Tab
              idx={idx}
              key={tab}
              name={tab}
              isActive={tab === activeTab}
              onClick={() => setActiveTab(tab)}
              onKeyDown={(event) => moveBetweenTabs(event, idx)}
              buttonRef={(node) => {
                tabRefs.current[idx] = node;
              }}
            />
          ))}
        </SettingsCard>
        {activeTab === "Account" && <AccountTab index={0} />}
        {activeTab === "Notifications" && <NotificationTab index={1} />}
        {activeTab === "Privacy and data" && <PrivacyTab index={2} />}
      </div>
    </div>
  );
}

function Tab({
  idx,
  name,
  isActive,
  onClick,
  onKeyDown,
  buttonRef,
}: {
  idx: number;
  name: string;
  isActive: boolean;
  onClick?: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  buttonRef?: (node: HTMLButtonElement | null) => void;
}) {
  return (
    <button
      ref={buttonRef}
      role="tab"
      id={`tab-${idx}`}
      type="button"
      aria-selected={isActive}
      // Only the open tab's panel is on the page.
      aria-controls={isActive ? `panel-${idx}` : undefined}
      tabIndex={isActive ? 0 : -1}
      onKeyDown={onKeyDown}
      className={cn(
        "w-full text-start px-3.5 py-3 rounded-lg focus:ring-2 focus:ring-brand-600/20 leading-[100%] font-medium transition-colors duration-200 ease-out motion-reduce:transition-none",
        isActive ? "bg-brand-100 text-brand-700" : "hover:bg-muted",
      )}
      onClick={onClick}
    >
      {name}
    </button>
  );
}
