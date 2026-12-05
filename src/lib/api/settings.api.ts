import { api } from "./axios";
import type {
  NotificationPreference,
  NotificationId,
} from "@/features/settings/settings.types";

export async function fetchNotificationPreference(): Promise<NotificationPreference> {
  const { data } = await api.get<NotificationPreference>(
    "/me/notification-preferences",
  );
  return data;
}

export async function PatchNotificationPreference(
  id: NotificationId,
  channel: "inAppEnabled" | "emailEnabled",
  enabled: boolean,
) {
  const { data } = await api.patch(`/me/notification-preferences/${id}`, {
    [channel]: enabled,
  });

  return data;
}
