import { fromApiLevel } from "../../features/catalog/catalog.types";
import { useSession } from "./session";

/** The parts of the signed-in user this needs. */
interface AccountProfile {
  id: string;
  careerStage?: string | null;
  careerInterests?: Array<{ slug: string }> | null;
}

interface AuthSnapshot {
  user: AccountProfile | null;
  isHydrating: boolean;
}

function startFromAccount(user: AccountProfile) {
  useSession.setState({
    level: fromApiLevel(user.careerStage),
    interest: user.careerInterests?.[0]?.slug ?? null,
  });
}

/**
 * Keeps the onboarding answers to one browsing session (PRD FR-01). What someone
 * answered while signed out is forgotten when they sign in, sign up or sign out,
 * so it never reaches their account. A signed-in person's catalogue starts from
 * the level and interest saved on their profile instead.
 *
 * Restoring a session on reload isn't a sign-in: their answers stay, and the
 * profile only fills a level they haven't picked in this tab yet.
 */
export function syncOnboardingSession(state: AuthSnapshot, prev: AuthSnapshot) {
  const userId = state.user?.id ?? null;
  const prevUserId = prev.user?.id ?? null;
  if (userId === prevUserId) return;

  const session = useSession.getState();

  if (!state.user) {
    session.resetSession();
    return;
  }

  if (prev.isHydrating) {
    if (session.level === null) startFromAccount(state.user);
    return;
  }

  session.resetSession();
  startFromAccount(state.user);
}
