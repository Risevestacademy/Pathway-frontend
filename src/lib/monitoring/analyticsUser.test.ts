import { afterEach, describe, expect, it, vi } from "vitest";
import { analyticsOptions } from "./analyticsConfig";
import { syncAnalyticsUser } from "./analyticsUser";
import { analytics } from "./events";

const identify = vi.spyOn(analytics, "identify").mockImplementation(() => {});
const logout = vi.spyOn(analytics, "logout").mockImplementation(() => {});

afterEach(() => {
  identify.mockClear();
  logout.mockClear();
});

const signedIn = (id: string) => ({ user: { id } });
const signedOut = { user: null };

describe("syncAnalyticsUser", () => {
  it("identifies the account by its id when someone signs in or a session is restored", () => {
    syncAnalyticsUser(signedIn("u1"), signedOut);

    expect(identify).toHaveBeenCalledWith("u1");
    expect(logout).not.toHaveBeenCalled();
  });

  it("resets when they sign out or the session expires", () => {
    syncAnalyticsUser(signedOut, signedIn("u1"));

    expect(logout).toHaveBeenCalledOnce();
    expect(identify).not.toHaveBeenCalled();
  });

  it("does nothing when the same person's token is refreshed", () => {
    syncAnalyticsUser(signedIn("u1"), signedIn("u1"));
    syncAnalyticsUser(signedOut, signedOut);

    expect(identify).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
  });

  it("identifies the new account when another one signs in", () => {
    syncAnalyticsUser(signedIn("u2"), signedIn("u1"));

    expect(identify).toHaveBeenCalledWith("u2");
  });
});

describe("analyticsOptions", () => {
  it("records only the named events and page views: no autocapture, no session replay", () => {
    expect(analyticsOptions.autocapture).toBe(false);
    expect(analyticsOptions.disable_session_recording).toBe(true);
  });
});
