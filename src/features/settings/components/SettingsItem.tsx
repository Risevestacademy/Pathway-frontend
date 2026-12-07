import { cn } from "cn";

export default function SettingsItem({
  isHeader = false,
  heading,
  desc,
  children,
  border = true,
}: {
  isHeader?: boolean;
  heading: string;
  desc?: string;
  children?: React.ReactNode;
  border?: boolean;
}) {
  return (
    <div className={cn(border && "border-b border-border")}>
      <div
        className={cn(
          "py-4.5 px-4 sm:px-6 flex items-center justify-between gap-4",
          isHeader && "py-5",
        )}
      >
        <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere]">
          <h2 className="font-medium text-[18px] leading-[100%]">{heading}</h2>
          {desc && <p className="text-sm text-muted-foreground">{desc}</p>}
        </div>
        <div className="shrink-0">{children}</div>
      </div>
    </div>
  );
}
