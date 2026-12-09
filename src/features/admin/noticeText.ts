import type { DiffNotice } from "./adminSessions.types";

/** Copy for the delete blockers. Those with a count need `learnersAffected`. */
const BY_CODE: Record<string, string | ((learners: number) => string)> = {
  STEP_HAS_PROGRESS: (n) => `Cannot delete: ${n} learner(s) in progress. Move them or wait.`,
  STEP_HAS_TASKS: "Cannot delete: this step has tasks. Delete the tasks first.",
  TASK_HAS_PROGRESS: (n) => `Cannot delete: ${n} learner(s) completed this task.`,
  STAGE_HAS_STEPS: "Cannot delete: this stage has steps. Move or delete them first.",
  STAGE_HAS_QUIZ: "Cannot delete: this stage has a quiz. Delete the quiz first.",
  PATHWAY_HAS_STAGES: "Cannot delete: this pathway has stages. Delete the stages first.",
  QUESTION_HAS_ATTEMPTS: (n) => `Cannot delete: ${n} learner attempt(s) on this quiz.`,
};

/** What to say about a blocker or advisory; the server's message for other codes. */
export function noticeText({ code, message, learnersAffected: n }: DiffNotice): string {
  const copy = BY_CODE[code];
  if (typeof copy === "string") return copy;
  if (copy && n !== undefined) return copy(n);
  return n ? `${message} (${n} learner${n === 1 ? "" : "s"} affected)` : message;
}
