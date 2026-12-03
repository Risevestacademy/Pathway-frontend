import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { formatPageTitle, usePageTitle } from "./usePageTitle";

function Page({ title }: { title: string | null }) {
  usePageTitle(title);
  return null;
}

afterEach(() => {
  cleanup();
  document.title = "Pathway";
});

describe("formatPageTitle", () => {
  it("puts the page first and the app name last", () => {
    expect(formatPageTitle("Opportunities")).toBe("Opportunities · Pathway");
  });

  it("is just the app name when there's no page title", () => {
    expect(formatPageTitle(null)).toBe("Pathway");
    expect(formatPageTitle("")).toBe("Pathway");
  });
});

describe("usePageTitle", () => {
  it("sets the tab title for the page", () => {
    render(<Page title="Settings" />);

    expect(document.title).toBe("Settings · Pathway");
  });

  it("follows the title when the page's data arrives", () => {
    const { rerender } = render(<Page title={null} />);
    expect(document.title).toBe("Pathway");

    rerender(<Page title="Frontend Engineer roadmap" />);
    expect(document.title).toBe("Frontend Engineer roadmap · Pathway");
  });

  it("goes back to the app name when the page leaves", () => {
    const { unmount } = render(<Page title="Settings" />);

    unmount();

    expect(document.title).toBe("Pathway");
  });

  it("gives the remaining page its title back when another one leaves", () => {
    const first = render(<Page title="Dashboard" />);
    const second = render(<Page title="Notifications" />);
    expect(document.title).toBe("Notifications · Pathway");

    second.unmount();
    expect(document.title).toBe("Dashboard · Pathway");

    first.unmount();
    expect(document.title).toBe("Pathway");
  });
});
