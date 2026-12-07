import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { apiHandlers, renderAt, signIn, signOut } from "@/test/renderApp";
import { list } from "@/test/fixtures/careersApi.fixture";

vi.setConfig({ testTimeout: 90_000 });

const server = setupServer();
let saved: string[];
let activeId: string | null;
let calls: string[];

const first = list[0];

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
beforeEach(() => {
  saved = [];
  activeId = null;
  calls = [];
  server.use(
    http.get("*/me/careers", () =>
      HttpResponse.json(
        list
          .filter((career) => saved.includes(career.id))
          .map((career) => ({
            ...career,
            savedAt: "2026-12-07T10:00:00.000Z",
            isActivePathway: career.id === activeId,
            isRetired: false,
          })),
      ),
    ),
    http.put("*/careers/:id/save", ({ params }) => {
      calls.push(`save ${params.id}`);
      saved.push(params.id as string);
      return HttpResponse.json({ careerId: params.id, savedAt: "2026-12-07T10:00:00.000Z" });
    }),
    http.delete("*/careers/:id/save", ({ params }) => {
      calls.push(`remove ${params.id}`);
      saved = saved.filter((id) => id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    ...apiHandlers(),
  );
  signIn();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const heart = () => screen.findByRole("button", { name: `Save ${first.title}` });

describe("Saved careers", () => {
  it("is reached from the explore tabs and says when nothing is saved", async () => {
    await renderAt("/careers/saved");

    const tabs = screen.getByRole("navigation", { name: "Explore sections" });
    expect(within(tabs).getByRole("link", { name: "Saved" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(await screen.findByText("No saved careers yet")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore careers" }).getAttribute("href")).toBe(
      "/careers",
    );
  });

  it("lists what is saved, and removes a career with its heart", async () => {
    saved = [first.id];
    await renderAt("/careers/saved");

    expect((await heart()).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(await heart());

    expect(await screen.findByText("No saved careers yet")).toBeTruthy();
    expect(calls).toEqual([`remove ${first.id}`]);
  });

  it("asks before removing the active pathway’s career", async () => {
    saved = [first.id];
    activeId = first.id;
    await renderAt("/careers/saved");

    await userEvent.click(await heart());
    expect(calls).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(calls).toEqual([`remove ${first.id}`]));
  });

  it("saves a career from the catalogue", async () => {
    await renderAt("/careers");

    expect((await heart()).getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(await heart());

    await waitFor(async () =>
      expect((await heart()).getAttribute("aria-pressed")).toBe("true"),
    );
    expect(calls).toEqual([`save ${first.id}`]);
  });

  it("asks a signed-out visitor to sign in first", async () => {
    signOut();
    const router = await renderAt("/careers/saved");

    expect(router.state.location.pathname).toBe("/login");
  });
});
