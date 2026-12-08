import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { TeamMember } from "../admin.workflow";
import { MemberPage } from "./MemberPage";

let members: TeamMember[] = [];
let isLoadingInvites = false;

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("../hooks/useCurrentMember", () => ({
  useCurrentMember: () => ({ isAdmin: true }),
}));
vi.mock("../hooks/useTeamMembers", () => ({
  useTeamMembers: () => ({ members, isLoadingInvites }),
}));
vi.mock("../hooks/useAdminCareers", () => ({
  useAdminCareers: () => ({ rows: [] }),
}));

const invited: TeamMember = {
  id: "invite-1",
  name: "Ada Obi",
  email: "ada@pathway.app",
  roles: ["editor"],
  careerAccess: "all",
  lastActive: "2026-10-01T00:00:00Z",
  serverManaged: true,
};

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

afterEach(() => {
  cleanup();
  members = [];
  isLoadingInvites = false;
});

describe("MemberPage", () => {
  it("shows someone who joined by invite, without pretending to change their access", () => {
    members = [invited];
    render(<MemberPage memberId="invite-1" />);

    expect(screen.getByRole("heading", { name: "Ada Obi" })).toBeTruthy();
    expect(screen.getByText(/can’t be changed here yet/)).toBeTruthy();
    expect(button("Save changes").disabled).toBe(true);
    expect(button("Remove Ada Obi").disabled).toBe(true);
  });

  it("waits for the invites before saying someone isn’t there", () => {
    isLoadingInvites = true;
    render(<MemberPage memberId="invite-1" />);

    expect(screen.queryByText("Person not found")).toBeNull();
  });

  it("says when there is no such person", () => {
    render(<MemberPage memberId="invite-9" />);

    expect(screen.getByText("Person not found")).toBeTruthy();
  });
});
