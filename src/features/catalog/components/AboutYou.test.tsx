import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSession } from "@/lib/stores/session";
import { useAuthStore } from "@/lib/stores/authStore";
import AboutYou from "./AboutYou";

const navigate = vi.hoisted(() => vi.fn());
const options = vi.hoisted(() => ({
  data: undefined as unknown,
  isPending: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => navigate,
}));

const addSkills = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  isPending: false,
  isError: false,
}));

vi.mock("@/features/skillCheck/hooks/useSkillCheckActions", () => ({
  useAddMySkills: () => addSkills,
}));

const answers = vi.hoisted(() => ({
  save: vi.fn(),
  interestsWith: (slug: string) => [slug],
  signedIn: false,
  isPending: false,
  isError: false,
}));

vi.mock("../hooks/useSaveOnboardingAnswers", () => ({
  useSaveOnboardingAnswers: () => answers,
}));

vi.mock("../hooks/useOnboardingOptions", () => ({
  useOnboardingOptions: () => options,
}));

const loaded = {
  educationLevels: [{ value: "BACHELOR", label: "Bachelor's degree" }],
  internshipOptions: [],
  experienceOptions: [{ value: "ZERO", label: "None yet" }],
  skills: [{ id: "s1", name: "Figma", description: null }],
  fields: [{ id: "f1", name: "Design", slug: "design" }],
};

beforeEach(() => {
  navigate.mockClear();
  options.refetch.mockClear();
  options.data = loaded;
  options.isPending = false;
  options.isError = false;
  addSkills.mutateAsync.mockReset().mockResolvedValue(undefined);
  addSkills.isError = false;
  answers.save.mockReset().mockResolvedValue(undefined);
  useAuthStore.setState({ accessToken: null, user: null });
  useSession.getState().clearOptional();
  useSession.getState().clearFilters();
});

afterEach(cleanup);

describe("AboutYou", () => {
  it("is step 2 of 3", () => {
    render(<AboutYou />);
    expect(screen.getByText("Step 2 of 3")).toBeTruthy();
  });

  it("adds experience rows up to the maximum", async () => {
    const user = userEvent.setup();
    render(<AboutYou />);
    const add = screen.getByRole("button", {
      name: "Add another experience",
    }) as HTMLButtonElement;

    await user.click(add);
    await user.click(add);

    expect(useSession.getState().experience).toHaveLength(3);
    expect(add.disabled).toBe(true);
    expect(screen.getByText("You can add up to 3 experiences")).toBeTruthy();
  });

  it("removes an experience row and moves focus to the experience group", async () => {
    const user = userEvent.setup();
    render(<AboutYou />);

    await user.click(
      screen.getByRole("button", { name: "Add another experience" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Remove experience entry 2" }),
    );

    expect(useSession.getState().experience).toHaveLength(1);
    expect(document.activeElement).toBe(
      screen.getByRole("group", { name: "Experience" }),
    );
  });

  it("shows a message when import cv is clicked", async () => {
    const user = userEvent.setup();
    render(<AboutYou />);

    await user.click(screen.getByRole("button", { name: "import cv" }));

    expect(screen.getByText(/CV import isn.t available yet/)).toBeTruthy();
  });

  it("shows an alert with a retry button when the options fail to load", async () => {
    const user = userEvent.setup();
    options.data = undefined;
    options.isError = true;
    render(<AboutYou />);

    expect(screen.getByRole("alert")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(options.refetch).toHaveBeenCalledTimes(1);
  });

  it("skip clears the answers and opens the careers list", async () => {
    const user = userEvent.setup();
    useSession.getState().setDegree("BACHELOR");
    render(<AboutYou />);

    await user.click(screen.getByRole("button", { name: "Skip for now" }));

    expect(useSession.getState().degree).toBeNull();
    expect(navigate).toHaveBeenCalledWith({ to: "/careers" });
  });

  it("next keeps the answers and opens the goals screen", async () => {
    const user = userEvent.setup();
    useSession.getState().setDegree("BACHELOR");
    render(<AboutYou />);

    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(useSession.getState().degree).toBe("BACHELOR");
    expect(navigate).toHaveBeenCalledWith({
      to: "/careers/onboarding/goals",
    });
  });

  describe("profile", () => {
    it("saves the chosen field and degree before moving on", async () => {
      const user = userEvent.setup();
      useSession.getState().setDegree("BACHELOR");
      useSession.getState().setInterest("design");
      render(<AboutYou />);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(answers.save).toHaveBeenCalledWith({
        careerInterests: ["design"],
        educationLevel: "BACHELOR",
      });
      expect(navigate).toHaveBeenCalledWith({ to: "/careers/onboarding/goals" });
    });

    it("stays on the step when the answers do not save", async () => {
      const user = userEvent.setup();
      useSession.getState().setInterest("design");
      answers.save.mockRejectedValue(new Error("offline"));
      render(<AboutYou />);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(navigate).not.toHaveBeenCalled();
    });
  });

  describe("skills", () => {
    const signIn = () =>
      useAuthStore.setState({
        accessToken: "token",
        user: { id: "u1", email: "a@b.c", role: "USER", fullName: null },
      });

    it("adds the chosen skills to a signed-in learner’s profile before moving on", async () => {
      const user = userEvent.setup();
      signIn();
      useSession.getState().setSkills(["s1"]);
      render(<AboutYou />);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(addSkills.mutateAsync).toHaveBeenCalledWith(["s1"]);
      expect(navigate).toHaveBeenCalledWith({ to: "/careers/onboarding/goals" });
    });

    it("keeps a signed-out learner’s skills on this device only", async () => {
      const user = userEvent.setup();
      useSession.getState().setSkills(["s1"]);
      render(<AboutYou />);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(addSkills.mutateAsync).not.toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith({ to: "/careers/onboarding/goals" });
    });

    it("stays on the step when the skills do not save", async () => {
      const user = userEvent.setup();
      signIn();
      useSession.getState().setSkills(["s1"]);
      addSkills.mutateAsync.mockRejectedValue(new Error("offline"));
      render(<AboutYou />);

      await user.click(screen.getByRole("button", { name: "Next" }));

      expect(navigate).not.toHaveBeenCalled();
    });
  });
});