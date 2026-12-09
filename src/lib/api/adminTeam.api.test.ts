import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { fetchAllTeamMembers } from "./adminTeam.api";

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
