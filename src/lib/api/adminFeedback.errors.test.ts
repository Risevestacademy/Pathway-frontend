import { describe, expect, it } from "vitest";
import { AxiosError, type AxiosResponse } from "axios";
import { feedbackErrorMessage } from "./adminFeedback.errors";

const failed = (status?: number) =>
  new AxiosError(
    "failed",
    undefined,
    undefined,
    undefined,
    status === undefined ? undefined : ({ status } as AxiosResponse),
  );

describe("feedbackErrorMessage", () => {
  it.each([
    [403, "Your role doesn’t have access to reports. Ask an admin."],
    [401, "Your session has expired. Sign in again to continue."],
    [500, "Something went wrong on our side. Please try again."],
    [undefined, "We couldn’t reach the server. Check your connection and try again."],
  ])("explains a %s", (status, message) => {
    expect(feedbackErrorMessage(failed(status))).toBe(message);
  });
});
