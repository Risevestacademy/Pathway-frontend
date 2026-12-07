import { isAxiosError, type AxiosRequestConfig } from "axios";
import { api } from "./axios";
import type { UserProfile } from "./users.api";

/** The phrase DELETE /me/account needs in `confirm`; the backend checks it exactly. */
export const DELETE_CONFIRMATION = "DELETE";

/** The new password rule from the backend's ChangePasswordDto. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** How long an email change code lasts (OTP_TTL_MINUTES on the backend). */
export const EMAIL_CHANGE_CODE_MINUTES = 15;

/** The longest a data export link lasts: the backend caps its lifetime at 7 days. */
export const DATA_EXPORT_LINK_MAX_DAYS = 7;

/** The form field a server error belongs to, so a dialog can show it there. */
export type AccountField =
  | "currentPassword"
  | "newPassword"
  | "confirmPassword"
  | "newEmail"
  | "code"
  | "confirm";

const FIELDS: readonly AccountField[] = [
  "currentPassword",
  "newPassword",
  "confirmPassword",
  "newEmail",
  "code",
  "confirm",
];

/** A failed account request, with a message to show and the server's code when it sends one. */
export class AccountRequestError extends Error {
  readonly code?: string;
  readonly status?: number;
  readonly field?: AccountField;

  constructor(
    message: string,
    options: { code?: string; status?: number; field?: AccountField; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "AccountRequestError";
    this.code = options.code;
    this.status = options.status;
    this.field = options.field;
  }
}

interface ErrorBody {
  code?: unknown;
  error?: unknown;
  fields?: unknown;
}

function errorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  const body = (error.response?.data ?? {}) as ErrorBody;
  if (typeof body.code === "string") return body.code;
  return typeof body.error === "string" ? body.error : undefined;
}

function invalidField(fields: unknown): AccountField | undefined {
  if (!fields || typeof fields !== "object") return undefined;
  return FIELDS.find((field) => field in fields);
}

const VALIDATION_MESSAGES: Record<AccountField, string> = {
  currentPassword: "Enter your current password.",
  newPassword: `Use ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`,
  confirmPassword: "Must match new password.",
  newEmail: "Enter a valid email address.",
  code: "Enter the 6-digit code from the email.",
  confirm: `Type ${DELETE_CONFIRMATION} to confirm.`,
};

function toAccountError(error: unknown, fallback: string): AccountRequestError {
  if (!isAxiosError(error)) return new AccountRequestError(fallback, { cause: error });
  if (!error.response) {
    return new AccountRequestError(
      "We couldn’t reach the server. Check your connection and try again.",
      { cause: error },
    );
  }

  const status = error.response.status;
  const code = errorCode(error);
  const make = (message: string, field?: AccountField) =>
    new AccountRequestError(message, { code, status, field, cause: error });

  switch (code) {
    case "INVALID_CURRENT_PASSWORD":
      return make("That password isn’t right. Check it and try again.", "currentPassword");
    case "PASSWORD_NOT_SET":
      return make(
        "Your account signs in with Google, so it has no password yet. Set one with “Forgot password” on the login page, then try again.",
      );
    case "PASSWORD_MISMATCH":
      return make("Must match new password.", "confirmPassword");
    case "EMAIL_UNCHANGED":
      return make("That’s already your email address. Enter a different one.", "newEmail");
    case "INVALID_OR_EXPIRED_CODE":
      return make("That code is wrong or has expired. Check it, or send a new one.", "code");
    case "EXPORT_LIMIT_REACHED":
      return make(
        "You’ve already asked for a copy in the last 24 hours. Check your email for the link, or try again tomorrow.",
      );
    case "STAFF_CANNOT_DELETE":
      return make("Staff accounts can’t be deleted from Settings.");
    case "VALIDATION_ERROR": {
      const field = invalidField((error.response.data as ErrorBody).fields);
      return make(field ? VALIDATION_MESSAGES[field] : "Please check your details and try again.", field);
    }
  }

  if (status === 401) return make("Your session has ended. Sign in again, then try again.");
  if (status === 429) return make("Too many attempts. Please wait a moment and try again.");
  if (status >= 500) return make("Something went wrong on our side. Please try again.");
  return make(fallback);
}

/**
 * For requests that check the current password. Their 401 with
 * INVALID_CURRENT_PASSWORD means a wrong password, not an expired session, so
 * the first try skips the refresh-and-retry. Any other 401 is the session
 * itself: send it again the usual way, which refreshes the token (or ends the
 * session) like every other request. The password was never checked on the
 * first try, because the token was rejected before it.
 */
async function sendWithPassword<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const { data } = await api.request<T>({ ...config, skipAuthRefresh: true });
    return data;
  } catch (error) {
    if (
      isAxiosError(error) &&
      error.response?.status === 401 &&
      errorCode(error) !== "INVALID_CURRENT_PASSWORD"
    ) {
      const { data } = await api.request<T>(config);
      return data;
    }
    throw error;
  }
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/**
 * PATCH /me/password (204). The backend then ends every session, this one
 * included, so the caller must sign in again to stay signed in.
 */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  try {
    await sendWithPassword({ method: "PATCH", url: "/me/password", data: input });
  } catch (error) {
    throw toAccountError(error, "We couldn’t change your password. Please try again.");
  }
}

export interface RequestEmailChangeInput {
  newEmail: string;
  currentPassword: string;
}

/**
 * POST /me/email/change (204). Sends a 6-digit code to the new address. It
 * answers the same way when the address belongs to another account, so a code
 * may never arrive.
 */
export async function requestEmailChange(input: RequestEmailChangeInput): Promise<void> {
  try {
    await sendWithPassword({ method: "POST", url: "/me/email/change", data: input });
  } catch (error) {
    throw toAccountError(error, "We couldn’t send a code. Please try again.");
  }
}

/** The account as POST /me/email/change/verify returns it. */
export type AccountUser = UserProfile & { analyticsEnabled?: boolean };

/**
 * POST /me/email/change/verify. Moves the account to the new address and ends
 * every session, this one included.
 */
export async function verifyEmailChange(code: string): Promise<AccountUser> {
  try {
    const { data } = await api.post<AccountUser | { data: AccountUser }>(
      "/me/email/change/verify",
      { code },
    );
    return "data" in data ? data.data : data;
  } catch (error) {
    throw toAccountError(error, "We couldn’t confirm your email. Please try again.");
  }
}

/** POST /me/data-export (202). The backend builds the file and emails a one-time download link. */
export async function requestDataExport(): Promise<void> {
  try {
    await api.post("/me/data-export");
  } catch (error) {
    throw toAccountError(error, "We couldn’t request your data. Please try again.");
  }
}

export interface DeleteAccountInput {
  currentPassword: string;
  /** Must be DELETE_CONFIRMATION. */
  confirm: string;
}

/** DELETE /me/account (204). Removes the account's data and ends every session. */
export async function deleteAccount(input: DeleteAccountInput): Promise<void> {
  try {
    await sendWithPassword({ method: "DELETE", url: "/me/account", data: input });
  } catch (error) {
    throw toAccountError(error, "We couldn’t delete your account. Please try again.");
  }
}
