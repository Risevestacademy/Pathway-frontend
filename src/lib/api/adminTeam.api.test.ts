import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { fetchAllTeamMembers, removeTeamMember, updateTeamMemberRole } from "./adminTeam.api";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());

const dto = (id: string) => ({ id, email: `${id}@example.com`, name: id, role: "EDITOR" });

describe("fetchAllTeamMembers", () => {
  it("follows the cursor until the last page", async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get("*/admin/teams/members", ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        cursors.push(cursor);
        return HttpResponse.json(
          cursor
            ? { items: [dto("b")], nextCursor: null }
            : { items: [dto("a")], nextCursor: "next" },
        );
      }),
    );

    const members = await fetchAllTeamMembers();

    expect(members.map((m) => m.id)).toEqual(["a", "b"]);
    expect(cursors).toEqual([null, "next"]);
  });

  it("stops when the server repeats a cursor", async () => {
    server.use(
      http.get("*/admin/teams/members", () =>
        HttpResponse.json({ items: [dto("a")], nextCursor: "same" }),
      ),
    );

    expect((await fetchAllTeamMembers()).map((m) => m.id)).toEqual(["a"]);
  });

  it("explains a 403 in plain words", async () => {
    server.use(http.get("*/admin/teams/members", () => new HttpResponse(null, { status: 403 })));

    await expect(fetchAllTeamMembers()).rejects.toThrow("Only admins can see the team.");
  });
});

const refuse = (code: string, status: number, details?: unknown) =>
  HttpResponse.json({ code, details }, { status });

describe("updateTeamMemberRole", () => {
  it("sends the new role for that person", async () => {
    let body: unknown;
    server.use(
      http.patch("*/admin/teams/members/u1", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(dto("u1"));
      }),
    );

    await updateTeamMemberRole("u1", "REVIEWER");

    expect(body).toEqual({ role: "REVIEWER" });
  });

  it.each([
    ["LAST_ADMIN", 409, /only admin/i],
    ["CANNOT_CHANGE_OWN_ROLE", 403, /your own role/i],
    ["MEMBER_NOT_FOUND", 404, /no longer on the team/i],
  ])("explains %s in plain words", async (code, status, message) => {
    server.use(http.patch("*/admin/teams/members/u1", () => refuse(code, status)));

    await expect(updateTeamMemberRole("u1", "EDITOR")).rejects.toThrow(message);
  });
});

describe("removeTeamMember", () => {
  it("removes that person", async () => {
    let removed = false;
    server.use(
      http.delete("*/admin/teams/members/u1", () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await removeTeamMember("u1");

    expect(removed).toBe(true);
  });

  it("says they have unfinished drafts, and how many", async () => {
    server.use(
      http.delete("*/admin/teams/members/u1", () =>
        refuse("MEMBER_HAS_OPEN_SESSIONS", 409, { sessionIds: ["a", "b"] }),
      ),
    );

    await expect(removeTeamMember("u1")).rejects.toThrow(/2 drafts/);
  });

  it("explains removing the only admin", async () => {
    server.use(http.delete("*/admin/teams/members/u1", () => refuse("LAST_ADMIN", 409)));

    await expect(removeTeamMember("u1")).rejects.toThrow(/only admin/i);
  });
});
