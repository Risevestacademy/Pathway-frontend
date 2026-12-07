import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { AdminCareerRow } from "../admin.utils";
import { useAdminStore } from "../adminStore";
import { RetireCareerDialog } from "./CareerStatusDialogs";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
beforeEach(() => useAdminStore.getState().reset());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const career = { id: "c1", title: "QA Engineer" } as AdminCareerRow;

function open(onClose = vi.fn()) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <RetireCareerDialog career={career} onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

const confirm = () => userEvent.click(screen.getByRole("button", { name: "Retire career" }));

describe("RetireCareerDialog", () => {
  it("retires on the server, dropping any status kept in this browser", async () => {
    let called = false;
    server.use(
      http.patch("*/admin/careers/c1/retire", () => {
        called = true;
        return HttpResponse.json({ id: "c1", status: "RETIRED" });
      }),
    );
    useAdminStore.getState().setStatus("c1", "published");
    const onClose = open();

    await confirm();

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(called).toBe(true);
    expect(useAdminStore.getState().statusOverrides).toEqual({});
  });

  it.each([
    [403, undefined, "Only publishers and admins can retire careers."],
    [409, "CAREER_NOT_PUBLISHED", "Only a published career can be retired."],
    [404, undefined, "This career no longer exists."],
  ])("stays open and explains a %i", async (status, code, message) => {
    server.use(
      http.patch("*/admin/careers/c1/retire", () => HttpResponse.json({ code }, { status })),
    );
    const onClose = open();

    await confirm();

    expect(await screen.findByText(message)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
