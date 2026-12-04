export type NotificationId =
  | "ROADMAP_UPDATES"
  | "NEW_OPENINGS"
  | "FEEDBACK_REPLIES"
  | "RESOURCE_LINK_PROBLEMS"
  | "LEARNING_REMINDERS"
  | "STREAK_NUDGES";

// export interface NotificationSetting {
//   inAppEnabled: boolean;
//   emailEnabled: boolean;
// }

export interface NotificationPreference {
  ROADMAP_UPDATES: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
  NEW_OPENINGS: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
  FEEDBACK_REPLIES: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
  RESOURCE_LINK_PROBLEMS: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
  LEARNING_REMINDERS: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
  STREAK_NUDGES: {
    inAppEnabled: boolean;
    emailEnabled: boolean;
  };
}

export interface UpdatePreferenceParams {
  id: NotificationId;
  channel: "inAppEnabled" | "emailEnabled";
  enabled: boolean;
}
