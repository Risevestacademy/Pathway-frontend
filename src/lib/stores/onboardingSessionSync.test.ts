import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "./authStore";
import { useSession } from "./session";

const account = {
  id: "u1",
  email: "ada@example.com",
  role: "USER",
  careerStage: "EARLY_CAREER",
  careerInterests: [{ id: "f2", name: "Design", slug: "design" }],
};

/** Someone browsing without an account who answered onboarding. */
function answerOnboardingSignedOut() {
  useAuthStore.setState({ user: null, accessToken: null, isHydrating: false });
  const session = useSession.getState();
  session.resetSession();
  session.setLevel("university-student");
  session.setInterest("software");
  session.setDegree("BACHELOR");
  session.setSkills(["s1"]);
}

beforeEach(answerOnboardingSignedOut);

describe("onboarding answers and the account", () => {
  it("forgets what was answered while signed out when someone signs in", () => {
    useAuthStore.getState().setAuth({ ...account, careerStage: null, careerInterests: [] }, "token");

    const session = useSession.getState();
    expect(session.level).toBeNull();
    expect(session.interest).toBeNull();
    expect(session.degree).toBeNull();
    expect(session.skills).toEqual([]);
  });

  it("starts a signed-in catalogue from the level and interest saved on the profile", () => {
    useAuthStore.getState().setAuth(account, "token");

    expect(useSession.getState().level).toBe("early-career");
    expect(useSession.getState().interest).toBe("design");
  });

  it("forgets the answers when someone signs out", () => {
    useAuthStore.getState().setAuth(account, "token");
    useSession.getState().setLevel("recent-graduate");

    useAuthStore.getState().clearAuth();

    expect(useSession.getState().level).toBeNull();
    expect(useSession.getState().interest).toBeNull();
  });

  it("keeps this tab's answers when a reload restores the session", () => {
    useAuthStore.setState({ isHydrating: true });

    useAuthStore.getState().setAuth(account, "token");

    expect(useSession.getState().level).toBe("university-student");
    expect(useSession.getState().degree).toBe("BACHELOR");
  });

  it("fills the level from the profile when a restored session has none", () => {
    useSession.getState().resetSession();
    useAuthStore.setState({ isHydrating: true });

    useAuthStore.getState().setAuth(account, "token");

    expect(useSession.getState().level).toBe("early-career");
  });

  it("leaves anonymous answers alone when there is no session to restore", () => {
    useAuthStore.setState({ isHydrating: true });

    useAuthStore.getState().clearAuth();

    expect(useSession.getState().level).toBe("university-student");
  });

  it("leaves the answers alone when only the access token changes", () => {
    useAuthStore.getState().setAuth(account, "token");
    useSession.getState().setLevel("recent-graduate");

    useAuthStore.getState().setAccessToken("new-token");
    useAuthStore.getState().setAuth(account, "newer-token");

    expect(useSession.getState().level).toBe("recent-graduate");
  });
});
