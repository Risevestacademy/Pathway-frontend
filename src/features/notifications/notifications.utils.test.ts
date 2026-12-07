import { describe, expect, it } from "vitest";
import type { AppNotification } from "./notifications.types";
import { countUnread, formatRelativeTime, groupNotifications, toAppNotification } from "./notifications.utils";

// Wednesday 18 November 2026, midday.
const NOW = new Date(2026, 10, 18, 12, 0, 0);
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

describe("formatRelativeTime", () => {
  it.each([
    [0, "Just now"],
    [30 * 1000, "Just now"],
    [MINUTE, "1 minute ago"],
    [40 * MINUTE, "40 minutes ago"],
    [HOUR, "1 hour ago"],
    [2 * HOUR, "2 hours ago"],
    [11 * HOUR, "11 hours ago"],
  ])("says how long ago for %i ms", (elapsed, label) => {
    expect(formatRelativeTime(ago(elapsed), NOW)).toBe(label);
  });

  it("says Yesterday for the previous calendar day, once it is a day or more back", () => {
    expect(formatRelativeTime(new Date(2026, 10, 17, 9, 0).toISOString(), NOW)).toBe("Yesterday");
  });

  it("gives the day and month for anything older this year", () => {
    expect(formatRelativeTime(new Date(2026, 9, 28, 9, 0).toISOString(), NOW)).toBe("28 Oct");
  });

  it("adds the year for an earlier year", () => {
    expect(formatRelativeTime(new Date(2025, 9, 28, 9, 0).toISOString(), NOW)).toBe("28 Oct 2025");
  });

  it("treats a time slightly in the future as just now", () => {
    expect(formatRelativeTime(ago(-5 * MINUTE), NOW)).toBe("Just now");
  });

  it("is empty for something that isn't a date", () => {
    expect(formatRelativeTime("string", NOW)).toBe("");
  });
});

describe("countUnread", () => {
  it("counts the notifications not yet read", () => {
    const item = (read: boolean) => ({
      id: String(Math.random()),
      kind: "STREAK" as const,
      title: "t",
      body: "b",
      createdAt: NOW.toISOString(),
      read,
    });

    expect(countUnread([item(false), item(true), item(false)])).toBe(2);
    expect(countUnread([])).toBe(0);
  });
});

describe("groupNotifications", () => {
  const at = (id: string, date: Date): AppNotification => ({
    id,
    kind: "STREAK",
    title: id,
    body: "b",
    createdAt: date.toISOString(),
    read: false,
  });

  it("splits today's notifications from earlier ones, keeping the order given", () => {
    const groups = groupNotifications(
      [
        at("a", new Date(2026, 10, 18, 11, 20)),
        at("b", new Date(2026, 10, 18, 7, 0)),
        at("c", new Date(2026, 10, 17, 20, 0)),
        at("d", new Date(2026, 9, 28, 9, 0)),
      ],
      NOW,
    );

    expect(groups.map((group) => group.label)).toEqual(["Today", "Earlier"]);
    expect(groups[0].items.map((n) => n.id)).toEqual(["a", "b"]);
    expect(groups[1].items.map((n) => n.id)).toEqual(["c", "d"]);
  });

  it("leaves out a group with nothing in it", () => {
    expect(groupNotifications([at("a", new Date(2026, 10, 18, 9, 0))], NOW).map((g) => g.label)).toEqual(["Today"]);
    expect(groupNotifications([at("c", new Date(2026, 10, 1, 9, 0))], NOW).map((g) => g.label)).toEqual(["Earlier"]);
    expect(groupNotifications([], NOW)).toEqual([]);
  });

  it("files a notification with an unreadable date under Earlier", () => {
    const broken = { ...at("x", NOW), createdAt: "string" };

    expect(groupNotifications([broken], NOW)[0].label).toBe("Earlier");
  });
});

describe("toAppNotification", () => {
  const dto = {
    id: "n1",
    type: "FEEDBACK_REPLIED",
    category: "FEEDBACK_REPLIES",
    title: "We replied to your feedback",
    body: "Open it to read the reply.",
    isRead: false,
    readAt: null,
    targetType: "FEEDBACK",
    targetId: "f1",
    createdAt: "2026-11-18T11:20:00.000Z",
  };

  it("maps an inbox item to a row", () => {
    expect(toAppNotification(dto)).toEqual({
      id: "n1",
      kind: "FEEDBACK_REPLY",
      title: "We replied to your feedback",
      body: "Open it to read the reply.",
      createdAt: "2026-11-18T11:20:00.000Z",
      read: false,
      careerId: null,
    });
  });

  it("keeps the career of a roadmap update, so it can open that career's My Pathway", () => {
    const roadmap = toAppNotification({
      ...dto,
      type: "ROADMAP_UPDATED",
      category: "ROADMAP_UPDATES",
      metadata: { careerId: "career-1" },
    });
    expect(roadmap.kind).toBe("ROADMAP_UPDATED");
    expect(roadmap.careerId).toBe("career-1");
  });

  it("gives a resolved report the feedback icon too", () => {
    expect(toAppNotification({ ...dto, type: "FEEDBACK_RESOLVED" }).kind).toBe("FEEDBACK_REPLY");
  });

  it("picks the icon from the category for a type the app doesn't know yet", () => {
    expect(toAppNotification({ ...dto, type: "ROADMAP_CHANGED", category: "ROADMAP_UPDATES" }).kind).toBe(
      "ROADMAP_UPDATED",
    );
    expect(toAppNotification({ ...dto, type: "SOMETHING_NEW", category: "NEW_OPENINGS" }).kind).toBe("OPENING");
  });
});
