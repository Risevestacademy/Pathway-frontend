import { create } from 'zustand'
import { syncAnalyticsUser } from '../monitoring/analyticsUser'
import { syncOnboardingSession } from './onboardingSessionSync'

interface User {
  id: string
  email: string
  role: string
  /** Present when the backend sends the person's name; any of them can be null. */
  firstName?: string | null
  fullName?: string | null
  name?: string
  /** The account's analytics setting, when the backend sends it. Defaults to true server-side. */
  analyticsEnabled?: boolean
  /** The level saved on the profile, as the API names it (e.g. "RECENT_GRAD"). */
  careerStage?: string | null
  /** Career interests saved on the profile. */
  careerInterests?: Array<{ id: string; name: string; slug: string }> | null
}

interface AuthState {
  user: User | null
  accessToken: string | null
  isHydrating: boolean
  setAuth: (user: User, accessToken: string) => void
  setAccessToken: (accessToken: string) => void
  clearAuth: () => void
  finishHydrating: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  accessToken: null,
  isHydrating: true,
  setAuth: (user, accessToken) => set({ user, accessToken }),
  setAccessToken: (accessToken) => set({ accessToken }),
  clearAuth: () => set({ user: null, accessToken: null }),
  finishHydrating: () => set({ isHydrating: false }),
}))

// Onboarding answers last one browsing session and never carry into an account.
useAuthStore.subscribe(syncOnboardingSession)
// Web analytics events carry the account id, like the backend's, so the two join up.
useAuthStore.subscribe(syncAnalyticsUser)

export const selectIsAuthenticated = (state: AuthState) =>
  Boolean(state.user && state.accessToken)

/** True while a reload's session restore is still running, so navs can hold off on "Log in". */
export const selectIsRestoringSession = (state: AuthState) =>
  state.isHydrating && !selectIsAuthenticated(state)