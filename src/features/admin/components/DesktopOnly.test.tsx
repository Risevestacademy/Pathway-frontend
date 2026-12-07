import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { DesktopOnly } from "./DesktopOnly";

vi.mock("@tanstack/react-router", () => ({
  createLink: () => (props: { children: React.ReactNode }) => <a href="/">{props.children}</a>,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A screen whose size can change after rendering. */
function screenSize(small: boolean) {
  let matches = small;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  return (next: boolean) =>
    act(() => {
      matches = next;
      listeners.forEach((listener) => listener());
    });
}

const page = (
  <DesktopOnly>
    <input aria-label="Draft" />
  </DesktopOnly>
);

describe("DesktopOnly", () => {
  it("doesn’t open the page on a phone", () => {
    screenSize(true);
    render(page);

    expect(screen.queryByLabelText("Draft")).toBeNull();
    expect(screen.getByText("Admin needs a larger screen")).toBeTruthy();
  });

  it("opens it on a larger screen", () => {
    screenSize(false);
    render(page);

    expect(screen.getByLabelText("Draft")).toBeTruthy();
    expect(screen.queryByText("Admin needs a larger screen")).toBeNull();
  });

  it("hides an open page when the window shrinks, without losing what was typed", () => {
    const resize = screenSize(false);
    render(page);
    const input = screen.getByLabelText<HTMLInputElement>("Draft");
    input.value = "unsaved";

    resize(true);

    expect(screen.getByText("Admin needs a larger screen")).toBeTruthy();
    expect(input.closest("[hidden]")).toBeTruthy();

    resize(false);

    expect(screen.getByLabelText<HTMLInputElement>("Draft").value).toBe("unsaved");
  });
});
