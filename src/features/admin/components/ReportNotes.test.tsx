import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { ReportNotes } from "./ReportNotes";

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
afterEach(() => {
  cleanup();
  server.resetHandlers();
});

const note = (id: string, body: string) => ({
  id,
  feedbackId: "r1",
  authorId: "u1",
  body,
  createdAt: "2026-12-04T17:00:00.000Z",
});

function serve(notes = [note("n1", "Checking this.")]) {
  server.use(
    http.get("*/admin/feedback/r1", () => HttpResponse.json({ id: "r1", notes })),
    http.post("*/admin/feedback/r1/notes", async ({ request }) => {
      const { body } = (await request.json()) as { body: string };
      notes.push(note("n2", body));
      return HttpResponse.json(notes.at(-1));
    }),
  );
}

function renderNotes() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ReportNotes reportId="r1" />
    </QueryClientProvider>,
  );
}

const box = () => screen.getByLabelText("Add a note") as HTMLTextAreaElement;

describe("ReportNotes", () => {
  it("lists the notes and adds one", async () => {
    serve();
    renderNotes();
    expect(await screen.findByText("Checking this.")).toBeTruthy();

    await userEvent.type(box(), "  Fixed the link.  ");
    await userEvent.click(screen.getByRole("button", { name: "Add note" }));

    expect(await screen.findByText("Fixed the link.")).toBeTruthy();
    await waitFor(() => expect(box().value).toBe(""));
  });

  it("keeps the text when adding fails", async () => {
    serve([]);
    server.use(
      http.post("*/admin/feedback/r1/notes", () => HttpResponse.json({}, { status: 500 })),
    );
    renderNotes();
    expect(await screen.findByText("No notes yet.")).toBeTruthy();

    await userEvent.type(box(), "Keep me");
    await userEvent.click(screen.getByRole("button", { name: "Add note" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(box().value).toBe("Keep me");
  });
});
