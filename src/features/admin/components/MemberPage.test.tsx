import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { useAuthStore } from "../../../lib/stores/authStore";
import type { TeamMember } from "../admin.workflow";
import { MemberPage } from "./MemberPage";

const navigate = vi.fn();
let members: TeamMember[] = [];
let isLoading = false;

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("../hooks/useCurrentMember", () => ({
  useCurrentMember: () => ({ isAdmin: true }),
}));
vi.mock("../hooks/useTeamMembers", () => ({
  useTeamMembers: () => ({ members, isLoading }),
}));

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());

const person = (id: string, over: Partial<TeamMember> = {}): TeamMember => ({
  id,
  name: "Ada Obi",
  email: "ada@pathway.app",
  roles: ["editor"],
  careerAccess: "all",
  lastActive: null,
  serverManaged: true,
  ...over,
});

beforeEach(() => {
  navigate.mockReset();
  useAuthStore.setState({
    user: { id: "me", email: "me@pathway.app", role: "ADMIN" },
    accessToken: "t",
  });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  members = [];
  isLoading = false;
});

function renderPage(memberId = "u1") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemberPage memberId={memberId} />
    </QueryClientProvider>,
  );
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const radio = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name: new RegExp(`^${name}`) });

describe("MemberPage", () => {
  it("shows the person's role, with nothing to save until it changes", () => {
    members = [person("u1")];
    renderPage();

    expect(screen.getByRole("heading", { name: "Ada Obi" })).toBeTruthy();
    expect(radio("Editor").checked).toBe(true);
    expect(button("Save changes").disabled).toBe(true);
  });

  it("changes the role on the server, then goes back to the team", async () => {
    members = [person("u1"), person("a1", { roles: ["admin"], email: "a@pathway.app" })];
    let body: unknown;
    server.use(
      http.patch("*/admin/teams/members/u1", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "u1" });
      }),
    );
    renderPage();

    await userEvent.click(radio("Reviewer"));
    await userEvent.click(button("Save changes"));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/team" }));
    expect(body).toEqual({ role: "REVIEWER" });
  });

  it("says why a role change was refused and stays on the page", async () => {
    members = [person("u1", { roles: ["admin"] })];
    server.use(
      http.patch("*/admin/teams/members/u1", () =>
        HttpResponse.json({ code: "LAST_ADMIN" }, { status: 409 }),
      ),
    );
    renderPage();

    await userEvent.click(radio("Editor"));
    await userEvent.click(button("Save changes"));

    expect((await screen.findByRole("alert")).textContent).toMatch(/only admin/i);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("won't let admins change or remove their own account", () => {
    members = [person("me", { roles: ["admin"] })];
    renderPage("me");

    expect(screen.getByText(/can’t change your own role or remove yourself/)).toBeTruthy();
    expect(radio("Editor").disabled).toBe(true);
    expect(button("Save changes").disabled).toBe(true);
    expect(button("Remove Ada Obi").disabled).toBe(true);
  });

  it("removes someone from the team after asking", async () => {
    members = [person("u1")];
    let removed = false;
    server.use(
      http.delete("*/admin/teams/members/u1", () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderPage();

    await userEvent.click(button("Remove Ada Obi"));
    expect(removed).toBe(false);
    await userEvent.click(button("Remove Ada"));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/admin/team" }));
    expect(removed).toBe(true);
  });

  it("says when removal is refused because of unfinished drafts", async () => {
    members = [person("u1")];
    server.use(
      http.delete("*/admin/teams/members/u1", () =>
        HttpResponse.json(
          { code: "MEMBER_HAS_OPEN_SESSIONS", details: { sessionIds: ["a"] } },
          { status: 409 },
        ),
      ),
    );
    renderPage();

    await userEvent.click(button("Remove Ada Obi"));
    await userEvent.click(button("Remove Ada"));

    expect((await screen.findByRole("alert")).textContent).toMatch(/1 draft/);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("waits for the team before saying someone isn’t there", () => {
    isLoading = true;
    renderPage("u9");

    expect(screen.queryByText("Person not found")).toBeNull();
  });

  it("says when there is no such person", () => {
    renderPage("u9");

    expect(screen.getByText("Person not found")).toBeTruthy();
  });
});
