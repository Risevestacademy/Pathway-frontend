import { isAxiosError } from "axios";

/** Why reports couldn't be loaded, without blaming the connection for a refusal. */
export function feedbackErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    if (!error.response) {
      return "We couldn’t reach the server. Check your connection and try again.";
    }
    if (error.response.status === 401) {
      return "Your session has expired. Sign in again to continue.";
    }
    if (error.response.status === 403) {
      return "Your role doesn’t have access to reports. Ask an admin.";
    }
  }
  return "Something went wrong on our side. Please try again.";
}
