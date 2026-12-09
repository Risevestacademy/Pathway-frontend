import { describe, expect, it } from "vitest";
import { toTeamMember } from "./adminTeam.types";

describe("toTeamMember", () => {
  it("keeps the server's id, name, email and role", () => {
    expect(
      toTeamMember({ id: "u1", email: "ada@example.com", name: "Ada Lovelace", role: "REVIEWER" }),
    ).toMatchObject({
      id: "u1",
      name: "Ada Lovelace",
      email: "ada@example.com",
      roles: ["reviewer"],
      serverManaged: true,
    });
  });

  it("makes a name from the email when the profile has none", () => {
    expect(
      toTeamMember({ id: "u2", email: "new.editor@example.com", name: null, role: "EDITOR" }).name,
    ).toBe("New Editor");
  });

  it("has no last-active time, which the server doesn't send", () => {
    expect(
      toTeamMember({ id: "u3", email: "a@b.co", name: "A", role: "ADMIN" }).lastActive,
    ).toBeNull();
  });
});
