import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";
import { useAuthStore } from "@/lib/stores/authStore";
import { useSession } from "@/lib/stores/session";
import { profileActivePathway as active, profileMe as me } from "@/test/fixtures/profile.fixture";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();

let patched: unknown[];
let putSkills: unknown[];

const catalogue = [
  { id: "k1", name: "Figma", description: null },
  { id: "k2", name: "User research", description: null },
  { id: "k3", name: "Prototyping", description: null },
];
const meWithSkills = { ...me, skills: [{ id: "k1", name: "Figma" }, { id: "k2", name: "User research" }] };
const fields = [
  { id: "f1", name: "Software", slug: "software" },
  { id: "f2", name: "Design", slug: "design" },
];
const onboardingOptions = {
  educationLevels: [
    { value: "BACHELOR_IN_PROGRESS", label: "Bachelor's (in progress)" },
    { value: "BACHELOR", label: "Bachelor's degree" },
  ],
  internshipOptions: [
    { value: "NONE", label: "None" },
    { value: "ONE", label: "One" },
  ],
  experienceOptions: [
    { value: "ZERO", label: "No experience" },
    { value: "UNDER_ONE", label: "Less than a year" },
  ],
  skills: [],
  fields,
};

type PatchBody = Record<string, unknown> & {
  firstName?: string;
  lastName?: string | null;
  careerInterests?: string[] | null;
};

/** What PATCH /users/me answers: the profile with the sent fields applied. */
function patchedProfile(body: PatchBody) {
  const next: Record<string, unknown> = { ...meWithSkills, ...body };
  if ("firstName" in body) {
    next.fullName = [body.firstName, body.lastName].filter(Boolean).join(" ");
  }
  if ("careerInterests" in body) {
    next.careerInterests = fields.filter((field) => body.careerInterests?.includes(field.slug));
  }
  return next;
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });
  // The Radix selects use pointer capture and scrolling, which jsdom lacks.
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});
beforeEach(() => {
  patched = [];
  putSkills = [];
  server.use(
    http.get("*/auth/me", () => HttpResponse.json(meWithSkills)),
    http.get("*/skills", () => HttpResponse.json(catalogue)),
    http.put("*/me/skills", async ({ request }) => {
      putSkills.push(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.get("*/me/active-pathway", () => HttpResponse.json(active)),
    http.patch("*/users/me", async ({ request }) => {
      const body = (await request.json()) as PatchBody;
      patched.push(body);
      return HttpResponse.json(patchedProfile(body));
    }),
    http.get("*/onboarding/options", () => HttpResponse.json(onboardingOptions)),
    http.get("*/fields", () => HttpResponse.json(fields)),
    ...apiHandlers(),
  );
  signIn();
  useAuthStore.setState({ user: { id: "u1", email: me.email, role: "USER", fullName: me.fullName } });
  useSession.setState({ level: null });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  signOut();
});
afterAll(() => server.close());

const editName = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Edit name" }));
  return {
    first: screen.getByLabelText("First name") as HTMLInputElement,
    last: screen.getByLabelText(/^Last name/) as HTMLInputElement,
  };
};

describe("Profile page", () => {
  it("shows the name, email and active pathway progress", async () => {
    await renderAt("/profile");

    expect((await screen.findByRole("heading", { name: "Ada Obi" })).textContent).toBe("Ada Obi");
    expect(screen.getByText("ada@example.com")).toBeTruthy();
    expect((await screen.findByRole("heading", { name: "Product Designer" })).textContent).toBe("Product Designer");
    expect(screen.getByText("5 of 16 steps complete")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("5");
    expect(screen.getByRole("link", { name: "Go to My Pathway" }).getAttribute("href")).toBe("/my-pathway/c1/overview");
  });

  it("shows education, experience and career interests with nothing added yet", async () => {
    await renderAt("/profile");

    for (const title of ["Education", "Experience", "Career interests"]) {
      expect(await screen.findByRole("heading", { name: title })).toBeTruthy();
    }
    expect(screen.queryByText("Coming soon")).toBeNull();
    expect(screen.getAllByText("Nothing added yet.")).toHaveLength(3);
  });

  it("saves education to the account, sending only what changed", async () => {
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Add education" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Level of study" }));
    await userEvent.click(await screen.findByRole("option", { name: "Bachelor's degree" }));
    await userEvent.type(screen.getByLabelText("Course of study"), "  Computer Science ");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Education saved.")).toBeTruthy();
    expect(patched).toEqual([{ educationLevel: "BACHELOR", courseOfStudy: "Computer Science" }]);
    expect(screen.getByText("Bachelor's degree")).toBeTruthy();
    expect(screen.getByText("Computer Science")).toBeTruthy();
  });

  it("saves experience to the account", async () => {
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Add experience" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Internships" }));
    await userEvent.click(await screen.findByRole("option", { name: "One" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Experience saved.")).toBeTruthy();
    expect(patched).toEqual([{ internshipCount: "ONE" }]);
  });

  it("saves career interests as field slugs", async () => {
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Add career interests" }));
    await userEvent.click(screen.getByRole("button", { name: "Select interests" }));
    await userEvent.click(await screen.findByRole("button", { name: "Design" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Career interests saved.")).toBeTruthy();
    expect(patched).toEqual([{ careerInterests: ["design"] }]);
    expect(screen.getByText("Design")).toBeTruthy();
  });

  it("keeps a section open and explains when it does not save", async () => {
    server.use(http.patch("*/users/me", () => new HttpResponse(null, { status: 500 })));
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Add education" }));
    await userEvent.type(screen.getByLabelText("School"), "Unilag");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not save your education/i);
    expect((screen.getByLabelText("School") as HTMLInputElement).value).toBe("Unilag");
  });

  it("closes a section without a request when nothing changed", async () => {
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Add experience" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("button", { name: "Add experience" })).toBeTruthy();
    expect(patched).toEqual([]);
  });

  it("lists the profile skills", async () => {
    await renderAt("/profile");

    const list = await screen.findByRole("list", { name: "Your skills" });
    expect(list.textContent).toContain("Figma");
    expect(list.textContent).toContain("User research");
  });

  it("saves the full list of skills, with the removed one left out", async () => {
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    await userEvent.click(await screen.findByRole("button", { name: "Remove Figma" }));
    await userEvent.click(screen.getByRole("button", { name: "Select skills" }));
    await userEvent.click(await screen.findByRole("button", { name: "Prototyping" }));
    await userEvent.click(screen.getByRole("button", { name: "Save skills" }));

    expect(await screen.findByText("Skills saved.")).toBeTruthy();
    expect(putSkills).toEqual([{ skillIds: ["k2", "k3"] }]);
  });

  it("keeps the skills editor open when saving fails", async () => {
    server.use(http.put("*/me/skills", () => new HttpResponse(null, { status: 500 })));
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save skills" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/skills did not save/i);
    expect(screen.getByRole("button", { name: "Save skills" })).toBeTruthy();
  });

  it("saves a new name and says so", async () => {
    await renderAt("/profile");
    const { first, last } = await editName();

    expect(document.activeElement).toBe(first);
    await userEvent.clear(first);
    await userEvent.type(first, "Adaeze");
    await userEvent.clear(last);
    await userEvent.type(last, " Okafor ");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("heading", { name: "Adaeze Okafor" })).textContent).toBe("Adaeze Okafor");
    expect(patched).toEqual([{ firstName: "Adaeze", lastName: "Okafor" }]);
    expect(screen.getByText("Name updated.")).toBeTruthy();
    expect(useAuthStore.getState().user?.fullName).toBe("Adaeze Okafor");
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Edit name" })));
  });

  it("shows the email as read-only with a note that changing it is coming", async () => {
    await renderAt("/profile");
    await editName();

    expect(screen.getByText("Email: ada@example.com")).toBeTruthy();
    expect(screen.getByText("Changing your email is coming soon.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /settings/i })).toBeNull();
  });

    it("asks for a first name before sending anything", async () => {
    await renderAt("/profile");
    const { first } = await editName();

    await userEvent.clear(first);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Enter your first name.")).toBeTruthy();
    expect(first.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(first);
    expect(patched).toEqual([]);

    await userEvent.type(first, "A");
    expect(screen.queryByText("Enter your first name.")).toBeNull();
  });

  it("lets the last name be left empty and sends null", async () => {
    await renderAt("/profile");
    const { last } = await editName();

    await userEvent.clear(last);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("heading", { name: "Ada" })).textContent).toBe("Ada");
    expect(patched).toEqual([{ firstName: "Ada", lastName: null }]);
  });

  it("rejects a name longer than 100 characters", async () => {
    await renderAt("/profile");
    const { last } = await editName();

    await userEvent.clear(last);
    await userEvent.click(last);
    await userEvent.paste("a".repeat(101));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Last name must be 100 characters or fewer.")).toBeTruthy();
    expect(patched).toEqual([]);
  });

  it("does not send a request when the name has not changed", async () => {
    await renderAt("/profile");
    await editName();

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("button", { name: "Edit name" })).toBeTruthy();
    expect(patched).toEqual([]);
  });

  it("keeps the form open and explains when saving fails", async () => {
    server.use(http.patch("*/users/me", () => new HttpResponse(null, { status: 500 })));
    await renderAt("/profile");
    const { first } = await editName();

    await userEvent.type(first, "x");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not save your name/i);
    expect((screen.getByLabelText("First name") as HTMLInputElement).value).toBe("Adax");
  });

  it("shows the server's rejection of a name", async () => {
    server.use(http.patch("*/users/me", () => HttpResponse.json({ message: ["bad"] }, { status: 400 })));
    await renderAt("/profile");
    const { first } = await editName();

    await userEvent.type(first, "x");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/Check it and try again/i);
  });

  it("cancels with the button or Escape and keeps the old name", async () => {
    await renderAt("/profile");
    const { first } = await editName();

    await userEvent.type(first, "zzz");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect((await screen.findByRole("heading", { name: "Ada Obi" })).textContent).toBe("Ada Obi");

    const again = await editName();
    expect(again.first.value).toBe("Ada");
    await userEvent.keyboard("{Escape}");
    expect(await screen.findByRole("button", { name: "Edit name" })).toBeTruthy();
    expect(patched).toEqual([]);
  });

  it("locks the other cards while the name is being edited", async () => {
    await renderAt("/profile");
    await editName();

    expect(screen.getByRole("radiogroup", { name: "Level" }).closest("[inert]")).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByRole("radiogroup", { name: "Level" }).closest("[inert]")).toBeNull());
  });

  it("saves the chosen level to the account and filters the catalogue by it", async () => {
    await renderAt("/profile");

    const graduate = await screen.findByRole("radio", { name: "Recent graduate" });
    await userEvent.click(graduate);

    expect(await screen.findByText("Level saved.")).toBeTruthy();
    expect(patched).toEqual([{ careerStage: "RECENT_GRAD" }]);
    expect((graduate as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "University student" }) as HTMLInputElement).checked).toBe(false);
    expect(useSession.getState().level).toBe("recent-graduate");
  });

  it("shows the level saved on the account, not one chosen while browsing", async () => {
    server.use(http.get("*/auth/me", () => HttpResponse.json({ ...meWithSkills, careerStage: "EARLY_CAREER" })));
    useSession.setState({ level: "university-student" });
    await renderAt("/profile");

    const early = await screen.findByRole("radio", { name: "Early-career professional" });
    expect((early as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole("radio", { name: "University student" }) as HTMLInputElement).checked).toBe(false);
  });

  it("puts the level back and explains when it does not save", async () => {
    server.use(http.patch("*/users/me", () => new HttpResponse(null, { status: 500 })));
    await renderAt("/profile");

    await userEvent.click(await screen.findByRole("radio", { name: "Recent graduate" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not save your level/i);
    expect((screen.getByRole("radio", { name: "Recent graduate" }) as HTMLInputElement).checked).toBe(false);
    expect(useSession.getState().level).toBeNull();
  });

  it("invites a learner with no pathway to explore careers", async () => {
    server.use(
      http.get("*/me/active-pathway", () =>
        HttpResponse.json({ career: null, pathway: null, progress: null, steps: [] }),
      ),
    );
    await renderAt("/profile");

    expect(await screen.findByText("You have not started a pathway yet.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore careers" }).getAttribute("href")).toBe("/careers");
  });

  it("offers a retry when the pathway fails to load", async () => {
    let calls = 0;
    server.use(
      http.get("*/me/active-pathway", () => {
        calls += 1;
        return calls === 1 ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(active);
      }),
    );
    await renderAt("/profile");

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not load your pathway/i);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("5 of 16 steps complete")).toBeTruthy();
  });

  it("offers a retry when the profile fails to load", async () => {
    let calls = 0;
    server.use(
      http.get("*/auth/me", () => {
        calls += 1;
        return calls === 1 ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(me);
      }),
    );
    await renderAt("/profile");

    expect((await screen.findByRole("alert")).textContent).toMatch(/could not load your profile/i);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findByRole("heading", { name: "Ada Obi" })).textContent).toBe("Ada Obi");
  });
});