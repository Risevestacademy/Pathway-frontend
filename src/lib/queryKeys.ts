import type { SessionContentType } from "../features/admin/adminSessions.types";
import type { FetchCareersParams } from "../features/careerDetail/career.types";
import type { FetchInvitesParams } from "./api/adminInvites.api";
import type { FetchAdminOpportunitiesParams } from "./api/adminOpportunities.api";
import type { FetchOpportunitiesParams } from "@/features/opportunities/opportunities.type";

/**
 * Every React Query key lives here. Hooks and the mutations that refresh them
 * must import from this file instead of typing keys inline, so a typo is a
 * compile error rather than a cache that quietly never refreshes.
 */
export const queryKeys = {
  careers: {
    all: ["careers"] as const,
    list: (params: FetchCareersParams) => ["careers", params] as const,
    details: ["career"] as const,
    detail: (careerId: string) => ["career", careerId] as const,
  },
  fields: ["fields"] as const,
  onboardingOptions: ["onboarding-options"] as const,
  pathways: ["pathway"] as const,
  pathway: (careerId: string) => ["pathway", careerId] as const,
  pathwayDetail: (pathwayId: string) => ["pathway-detail", pathwayId] as const,
  /** Each resource with the signed-in person's completion, so it is per person. */
  pathwayResources: (userId: string, pathwayId: string) =>
    ["pathway-resources", userId, pathwayId] as const,
  /** Each task with the signed-in person's completion and checklist counts. */
  pathwayTasks: (userId: string, pathwayId: string) =>
    ["pathway-tasks", userId, pathwayId] as const,
  /** One task's page: its checklist with the person's ticks, so it is per person. */
  pathwayTask: (userId: string, pathwayId: string, taskId: string) =>
    ["pathway-task", userId, pathwayId, taskId] as const,
  /** One resource's detail, as read from a given step (which sets its usage note). */
  pathwayResource: (
    userId: string,
    pathwayId: string,
    resourceId: string,
    stepId: string | null,
  ) => ["pathway-resource", userId, pathwayId, resourceId, stepId] as const,
  stageQuiz: {
    all: ["stage-quiz"] as const,
    questions: (pathwayId: string, stageId: string) =>
      ["stage-quiz", pathwayId, stageId, "questions"] as const,
    result: (pathwayId: string, stageId: string) =>
      ["stage-quiz", pathwayId, stageId, "result"] as const,
    /** What a submit returned (XP, streak), handed to the result page once. */
    submission: (careerId: string, stageId: string) =>
      ["stage-quiz", "submission", careerId, stageId] as const,
  },
  profile: (userId: string) => ["profile", userId] as const,
  notifications: {
    all: ["notifications"] as const,
    list: (userId: string, filter: string) => ["notifications", userId, "list", filter] as const,
    unreadCount: (userId: string) => ["notifications", userId, "unread-count"] as const,
  },
  progress: {
    all: ["progress"] as const,
    active: (userId: string) => ["progress", userId, "active"] as const,
    saved: (userId: string) => ["progress", userId, "saved"] as const,
    savedCareers: (userId: string) => ["progress", userId, "careers"] as const,
    dashboard: (userId: string) => ["progress", userId, "dashboard"] as const,
    /** One pathway's progress read, including the step the server suggests next. */
    pathway: (userId: string, pathwayId: string) => ["progress", userId, "pathway", pathwayId] as const,
  },
  realRoadmap: (careerId: string | null) => ["real-roadmap", careerId] as const,
  skillCheck: {
    all: ["skill-check"] as const,
    /** Every cached assessment for the user, to refresh after a save. */
    assessments: (userId: string) =>
      ["skill-check", userId, "assessment"] as const,
    /** Keyed by career, so switching the active pathway anywhere loads its own assessment. */
    assessment: (userId: string, careerId: string) =>
      ["skill-check", userId, "assessment", careerId] as const,
  },
  skills: ["skills"] as const,
  admin: {
    feedback: ["admin", "feedback"] as const,
    invites: {
      all: ["admin", "invites"] as const,
      list: (params: FetchInvitesParams) =>
        ["admin", "invites", params] as const,
      accepted: ["admin", "invites", "accepted"] as const,
    },
    team: {
      members: ["admin", "team", "members"] as const,
    },
    careers: {
      all: ["admin", "careers"] as const,
      list: ["admin", "careers", "list"] as const,
      stages: (pathwayId: string) => ["admin", "careers", "stages", pathwayId] as const,
      tasks: (pathwayId: string) => ["admin", "careers", "tasks", pathwayId] as const,
      detail: (careerId: string) =>
        ["admin", "careers", "detail", careerId] as const,
    },
    opportunities: {
      all: ["admin", "opportunities"] as const,
      lists: ["admin", "opportunities", "list"] as const,
      list: (params: FetchAdminOpportunitiesParams) =>
        ["admin", "opportunities", "list", params] as const,
      /** One listing as the editor knows it (see OpportunityRecord). */
      detail: (id: string) => ["admin", "opportunities", "detail", id] as const,
    },
    /** Edit sessions (drafts of content), not sign-in sessions. */
    sessions: {
      all: ["admin", "sessions"] as const,
      reviewQueue: ["admin", "sessions", "in-review"] as const,
      approved: (contextId: string) => ["admin", "sessions", "approved", contextId] as const,
      approvedQueue: ["admin", "sessions", "approved-queue"] as const,
      openDrafts: ["admin", "sessions", "open-draft"] as const,
      openDraft: (contextType: SessionContentType, contextId: string) =>
        ["admin", "sessions", "open-draft", contextType, contextId] as const,
      detail: (sessionId: string) => ["admin", "sessions", "detail", sessionId] as const,
      mine: (contextType: SessionContentType, contextId: string) =>
        ["admin", "sessions", "mine", contextType, contextId] as const,
      reviews: (sessionId: string) => ["admin", "sessions", "reviews", sessionId] as const,
      diff: (sessionId: string) => ["admin", "sessions", "diff", sessionId] as const,
      snapshots: (sessionId: string) => ["admin", "sessions", "snapshots", sessionId] as const,
    },
  },
  opportunities: {
    list: (params: FetchOpportunitiesParams) =>
      ["opportunities", params] as const,
    /** Keyed on sign-in too: only a signed-in request comes back with `isSaved`. */
    detail: (id: string, signedIn: boolean) =>
      ["opportunities", "detail", id, { signedIn }] as const,
  },
  settings: {
    notificationPreferences: {
      list: (userId: string) => ["notificationPreference", userId] as const,
      update: ["update-notification-preference"],
    },
  },
};
