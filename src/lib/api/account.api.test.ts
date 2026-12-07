import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  AccountRequestError,
  changePassword,
  deleteAccount,
  requestDataExport,
  requestEmailChange,
  verifyEmailChange,
} from "./account.api";
import { __resetAuthInterceptorState } from "./axios";
import { useAuthStore } from "../stores/authStore";

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  __resetAuthInterceptorState();
  useAuthStore.getState().setAuth({ id: "u1", email: "a@b.c", role: "USER" }, "token");
});
afterEach(() => {
  server.resetHandlers();
  useAuthStore.getState().clearAuth();
});
afterAll(() => server.close());

/** The backend's error body, as its HttpExceptionFilter writes it. */
function domainError(status: number, code: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { statusCode: status, message: code, error: "ERROR", code, ...extra },
    { status },
  );
}

async function caught(promise: Promise<unknown>): Promise<AccountRequestError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AccountRequestError) return error;
    throw error;
  }
  throw new Error("Expected the request to fail");
}

const passwords = {
  currentPassword: "old-password",
  newPassword: "new-password",
  confirmPassword: "new-password",
};

describe("changePassword", () => {
  it("sends PATCH /me/password with the three fields and the token", async () => {
    let body: unknown;
    let auth: string | null = null;
    server.use(
      http.patch("*/me/password", async ({ request }) => {
        body = await request.json();
        auth = request.headers.get("Authorization");
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await changePassword(passwords);

    expect(body).toEqual(passwords);
    expect(auth).toBe("Bearer token");
  });

  it("puts a wrong current password on that field, without refreshing the session", async () => {
    let refreshes = 0;
    server.use(
      http.patch("*/me/password", () => domainError(401, "INVALID_CURRENT_PASSWORD")),
      http.post("*/auth/refresh", () => {
        refreshes += 1;
        return HttpResponse.json({ accessToken: "fresh" });
      }),
    );

    const error = await caught(changePassword(passwords));

    expect(error.code).toBe("INVALID_CURRENT_PASSWORD");
    expect(error.field).toBe("currentPassword");
    expect(error.message).toMatch(/password isn’t right/);
    expect(refreshes).toBe(0);
    expect(useAuthStore.getState().accessToken).toBe("token");
  });

  it("refreshes an expired token and tries once more", async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.patch("*/me/password", ({ request }) => {
        const auth = request.headers.get("Authorization");
        seen.push(auth);
        return auth === "Bearer fresh"
          ? new HttpResponse(null, { status: 204 })
          : HttpResponse.json({ statusCode: 401, error: "UNAUTHORIZED" }, { status: 401 });
      }),
      http.post("*/auth/refresh", () => HttpResponse.json({ accessToken: "fresh" })),
    );

    await changePassword(passwords);

    expect(seen).toEqual(["Bearer token", "Bearer token", "Bearer fresh"]);
  });

  it("explains a Google-only account", async () => {
    server.use(http.patch("*/me/password", () => domainError(400, "PASSWORD_NOT_SET")));

    const error = await caught(changePassword(passwords));

    expect(error.field).toBeUndefined();
    expect(error.message).toMatch(/signs in with Google/);
  });

  it("maps a validation error to its field", async () => {
    server.use(
      http.patch("*/me/password", () =>
        HttpResponse.json(
          { statusCode: 400, error: "VALIDATION_ERROR", fields: { newPassword: "too short" } },
          { status: 400 },
        ),
      ),
    );

    const error = await caught(changePassword(passwords));

    expect(error.field).toBe("newPassword");
    expect(error.message).toBe("Use 8 to 72 characters.");
  });
});

describe("requestEmailChange", () => {
  it("sends POST /me/email/change with the new email and the password", async () => {
    let body: unknown;
    server.use(
      http.post("*/me/email/change", async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await requestEmailChange({ newEmail: "new@b.c", currentPassword: "pw" });

    expect(body).toEqual({ newEmail: "new@b.c", currentPassword: "pw" });
  });

  it("says when the address is already the account's", async () => {
    server.use(http.post("*/me/email/change", () => domainError(400, "EMAIL_UNCHANGED")));

    const error = await caught(requestEmailChange({ newEmail: "a@b.c", currentPassword: "pw" }));

    expect(error.field).toBe("newEmail");
  });
});

describe("verifyEmailChange", () => {
  it("sends the code and returns the updated account", async () => {
    let body: unknown;
    server.use(
      http.post("*/me/email/change/verify", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "u1", email: "new@b.c", role: "USER", emailVerified: true });
      }),
    );

    const user = await verifyEmailChange("123456");

    expect(body).toEqual({ code: "123456" });
    expect(user.email).toBe("new@b.c");
  });

  it("explains a wrong or expired code", async () => {
    server.use(http.post("*/me/email/change/verify", () => domainError(400, "INVALID_OR_EXPIRED_CODE")));

    const error = await caught(verifyEmailChange("000000"));

    expect(error.field).toBe("code");
    expect(error.message).toMatch(/wrong or has expired/);
  });
});

describe("requestDataExport", () => {
  it("sends POST /me/data-export", async () => {
    let calls = 0;
    server.use(
      http.post("*/me/data-export", () => {
        calls += 1;
        return new HttpResponse(null, { status: 202 });
      }),
    );

    await requestDataExport();

    expect(calls).toBe(1);
  });

  it("explains the daily limit", async () => {
    server.use(http.post("*/me/data-export", () => domainError(429, "EXPORT_LIMIT_REACHED")));

    const error = await caught(requestDataExport());

    expect(error.message).toMatch(/last 24 hours/);
  });

  it("explains other rate limits", async () => {
    server.use(http.post("*/me/data-export", () => new HttpResponse(null, { status: 429 })));

    await expect(requestDataExport()).rejects.toThrow(/Too many attempts/);
  });

  it("says when the server can't be reached", async () => {
    server.use(http.post("*/me/data-export", () => HttpResponse.error()));

    await expect(requestDataExport()).rejects.toThrow(/couldn’t reach the server/);
  });
});

describe("deleteAccount", () => {
  it("sends DELETE /me/account with the password and the confirmation", async () => {
    let body: unknown;
    server.use(
      http.delete("*/me/account", async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await deleteAccount({ currentPassword: "pw", confirm: "DELETE" });

    expect(body).toEqual({ currentPassword: "pw", confirm: "DELETE" });
  });

  it("explains that staff accounts can't delete themselves", async () => {
    server.use(http.delete("*/me/account", () => domainError(403, "STAFF_CANNOT_DELETE")));

    await expect(deleteAccount({ currentPassword: "pw", confirm: "DELETE" })).rejects.toThrow(
      /Staff accounts/,
    );
  });
});
