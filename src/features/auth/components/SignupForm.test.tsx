import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmailAlreadyRegisteredError } from "../../../lib/api/auth.api";
import SignupForm from "./SignupForm";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("./AuthLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("./AuthGoogleButton", () => ({ default: () => null }));

afterEach(cleanup);

async function submitWith(error: Error) {
  render(
    <SignupForm
      onSubmit={() => Promise.reject(error)}
      onGoogleAuth={vi.fn()}
    />,
  );
  await userEvent.type(screen.getByPlaceholderText("First name"), "Ada");
  await userEvent.type(screen.getByPlaceholderText("Email address"), "ada@example.com");
  await userEvent.type(screen.getByPlaceholderText("Password"), "password123");
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("SignupForm", () => {
  it("offers to log in when the email is already registered", async () => {
    await submitWith(new EmailAlreadyRegisteredError());

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Log in instead" })).toBeTruthy();
  });

  it("sends the name without the spaces around it", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(<SignupForm onSubmit={onSubmit} onGoogleAuth={vi.fn()} />);

    await userEvent.type(screen.getByPlaceholderText("First name"), "  Mary Jane  ");
    await userEvent.type(screen.getByPlaceholderText("Last name"), " Watson ");
    await userEvent.type(screen.getByPlaceholderText("Email address"), "ada@example.com");
    await userEvent.type(screen.getByPlaceholderText("Password"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(onSubmit).toHaveBeenCalledWith({
      firstName: "Mary Jane",
      lastName: "Watson",
      email: "ada@example.com",
      password: "password123",
    });
  });

  it("asks for a name instead of sending one that is only spaces", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    render(<SignupForm onSubmit={onSubmit} onGoogleAuth={vi.fn()} />);

    await userEvent.type(screen.getByPlaceholderText("First name"), "   ");
    await userEvent.type(screen.getByPlaceholderText("Email address"), "ada@example.com");
    await userEvent.type(screen.getByPlaceholderText("Password"), "password123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Enter your first name.");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByPlaceholderText("First name"));
  });

  it("keeps the name within what the backend accepts", () => {
    render(<SignupForm onSubmit={vi.fn()} onGoogleAuth={vi.fn()} />);

    for (const name of ["First name", "Last name"]) {
      expect(screen.getByPlaceholderText(name).getAttribute("maxlength")).toBe("100");
    }
  });

  it("goes by the error type, not by its text", async () => {
    await submitWith(new Error("This email is already registered."));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Log in instead" })).toBeNull();
  });
});
