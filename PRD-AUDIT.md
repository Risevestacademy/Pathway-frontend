# PRD audit: functional requirements against what's shipped

**PRD:** Pathway PRD v0.3 (23 Sep 2026), §6 Functional requirements FR-01 to FR-14, plus §8 quality requirements.

**Audited:** 24 Nov 2026. **Updated:** 30 Nov 2026, for merges to `dev` since then:
- **Frontend `dev` at `e56ec7e`:** #85 (Settings page) and #86 (My Pathway backend integration). These aren't on `main` yet.
- **Backend `dev` at `92da68b`:** #176–#190 (notifications inbox and preferences, feedback notifications, and the new revisions system).
- **Branch `chore/close-prd-gaps`:** FR-01 items 1, 5 and 8; the frontend parts of FR-02, FR-04, FR-06 and FR-12; FR-08.2; FR-09; FR-10.2; FR-11. Not yet merged to `dev`.

**Method:** each acceptance criterion was checked against the code. Nothing was tested in a running app. The mobile app wasn't assessed.

**Paths:** plain paths are in this repo. Paths starting `BE/` are in `Pathway-backend`.

**Legend, web:**
- `[x]` done
- `[ ]` **Partial**: some of it works, and the note says what's missing
- `[ ]` **Not done**: missing, or the code does the opposite of the PRD
- `[ ]` **Process**: needs a team process rather than code

**Legend, backend** (shown as **Backend:** under each item):
- ✅ **Ready**: the API supports it
- 🟡 **Partial**: some support, and the note says what's missing
- ❌ **Missing**: needs backend work
- ➖ **Not needed**: frontend-only or a process item

Items changed in this update are marked **🔄 30 Nov**.

---

## What changed since 24 Nov

| Change | Effect on the audit |
|---|---|
| **Frontend #86:** My Pathway reads from the backend, and step, resource, task and checklist completion are saved there. Stage quizzes and practice tasks added. | **FR-06.1 is now done:** resource ticks are saved on the server. The tick failure banner is fixed. **FR-04.2 got worse:** "How to use it" now shows the new `usageNote` field, so learners see the curation rationale nowhere. Quizzes and tasks are beyond the PRD. |
| **Frontend #85:** Settings page with Account, Notifications and Privacy and data tabs | §8 is unchanged in status. The screens exist, but none call the API: the analytics switch, the notification toggles, change email and change password are all local state, and "Delete my account" is marked "coming soon". |
| **Backend #176, #177, #181:** in-app notifications inbox and preference endpoints | Notifications backend is now ✅ for the inbox. **FR-06.5 is still ❌:** there's no roadmap-changed notification type. |
| **Backend #178, #179:** feedback records the signed-in submitter and notifies them on a reply or resolution | FR-08: the backend can now notify reporters. The web doesn't show the inbox yet. |
| **Backend #180, #182–#190:** new revisions system (`/admin/sessions`) for careers, resources, skills, sources, outlook, pathways, stages, steps and tasks. The old content-revisions module is deprecated. | FR-07: the web admin should now be connected to `/admin/sessions`. **New gap:** the new system blocks reordering stages, steps and tasks. **FR-04.4:** a resource's status can now be set to `WITHDRAWN` through a revision. Still no review queue or restore. |
| **Branch `chore/close-prd-gaps`:** "Get started" goes to sign-up; catalogue and Explore loading and empty states; onboarding answers cleared at sign-in and sign-out; Level, Education, Experience and Career interests saved to the account | **FR-01.1 is done**, as recorded in [PRD-UPDATES.md](PRD-UPDATES.md) U-01. **FR-01.5 and FR-01.8 are done.** FR-01.2 is left as it is for now. |
| **Branch `chore/close-prd-gaps`:** outlook figures say what they mean; "unspecified" replaces guessed or hidden values; demand and growth wording follow the data; missing figures and every place's figures are shown | **FR-02.3 and FR-02.4 are done.** FR-02.1 and FR-02.2 now wait only on the backend: the education and certification notes, and the source. |
| **Branch `chore/close-prd-gaps`:** only courses say "Course:"; "Why this resource" and "Link last checked" shown to learners; resource reports filed against the resource | **FR-04's frontend part is done.** Items 1, 2 and 4 now wait on R-04 (certification currency) and on connecting the admin (FR-07). The counts don't change. |
| **Branch `chore/close-prd-gaps`:** the server's suggested next step used everywhere; "Continue step N" opens step N; progress labelled self-reported on the dashboard and career hero; hero shows real counts; notifications bell and page connected to the inbox | **FR-06.2 and FR-06.4 are done.** FR-06.5 now waits only on the backend's roadmap-changed notification (R-05). |
| **Branch `chore/close-prd-gaps`:** step, roadmap and task reports file against that item; contact email no longer pre-filled; analytics tied to the account ID; career and roadmap views tracked on Explore and My Pathway; PostHog autocapture and session replay off | **FR-08.2, FR-09.1 and FR-09.3 are done.** FR-09.1 needs two deploy settings (`ANALYTICS_ENABLED=true`, one PostHog project) before the data is usable. |

| **Branch `chore/close-prd-gaps`:** each skill gap links to its step | **FR-10 is done.** |
| **Branch `chore/close-prd-gaps`:** Compare uses `GET /careers/compare` for pay and demand, with sources and "not directly comparable" warnings; the Recommended tab explains itself | **FR-11 is done.** Compare also shows sources, which FR-02.2 still lacks on the career pages. |

| **Branch `chore/close-prd-gaps`:** listings show eligibility, related careers, the deadline or "Deadline not announced", and a link to the original when closed; listings can be reported; date and pay bugs fixed | **FR-12.1 is done.** FR-12.2 waits on the backend for verification (R-08). |

**Net change:** 42 criteria done (was 27), 16 partial (was 30), 7 not done (was 8).

---

## Summary

| FR | Requirement | Priority | Done | Partial | Not done | Status | Backend status |
|---|---|---|---|---|---|---|---|
| FR-01 | Onboard and explore the catalogue | P0 | **7** 🔄 | **1** 🔄 | **0** 🔄 | 🟢 Mostly done: item 2 left for now | ✅ Ready, including the profile fields |
| FR-02 | Understand a career and its outlook | P0 | **4** 🔄 | **2** 🔄 | 0 | 🟠 Partial: waiting on the backend for sources and entry notes | 🟡 Sources and two career notes aren't sent |
| FR-03 | Follow a roadmap | P0 | 3 | 1 | 0 | 🟢 Mostly done: waiting on the backend | 🟡 Publishing no longer requires steps (R-03) |
| FR-04 | Open curated learning resources | P0 | 1 | 3 | 0 | 🟠 Partial: waiting on R-04 and the admin (FR-07) | 🟡 No currency on certification cost (R-04); no link checks |
| FR-05 | Authenticate and save a pathway | P0 | 4 | 0 | 0 | 🟢 Done | ✅ Ready, except account deletion |
| FR-06 | Maintain self-reported progress | P0 | **5** 🔄 | **1** 🔄 | 0 | 🟢 Mostly done: waiting on the backend (R-05) | 🟡 Inbox ready; no roadmap-changed notice (R-05) |
| FR-07 | Maintain and publish content | P0 | 0 | 4 | 0 | 🔴 Web admin mostly not connected to the backend | 🟡 New revisions system; no review queue, restore or reordering |
| FR-08 | Collect actionable feedback | P0 | **3** 🔄 | **0** 🔄 | 0 | 🟢 Done | ✅ Ready, and notifies reporters |
| FR-09 | Observe usage and failures | P0 | **4** 🔄 | **0** 🔄 | 0 | 🟢 Done in code: two deploy settings needed | 🟡 Server events off by default |
| FR-10 | Self-reported skill gaps | P1 | **3** 🔄 | **0** 🔄 | 0 | 🟢 Done | 🟡 Compare's skill match (R-06) and the save response's gap count (R-07) don't follow the PRD |
| FR-11 | Compare and recommend careers | P1 | **2** 🔄 | **0** 🔄 | 0 | 🟢 Done | 🟡 Compare ready, except its skill match (R-06) |
| FR-12 | Surface opportunities | P1 | **2** 🔄 | **1** 🔄 | 0 | 🟢 Mostly done: verification waits on the backend (R-08) | 🟡 No verification endpoint or opportunity report target (R-08) |
| FR-13 | Skills assessment and headstart | P1 | 3 | 1 | 3 | 🔴 Built differently from the PRD | 🟡 Built to match the shipped flow, not the PRD |
| FR-14 | Post-step skill ratings | P1 | 1 | 2 | 4 | 🔴 Built differently from the PRD | ❌ No post-step ratings or history endpoint |
| | **Total (65 criteria)** | | **42** | **16** | **7** | | |

**P0 (FR-01 to FR-09): 31 of 43 criteria done, 12 partial, 0 not done.** The core learner journey works end to end: browse, open a career, follow its roadmap, open a resource, save a pathway and track progress. Since #86, progress is saved on the server, including resource ticks, tasks and checklists. Content publishing (FR-07), sources on statistics (FR-02) and the privacy basics in §8 remain the largest P0 gaps.

Many web gaps are **frontend-only**: the backend already has the endpoint or data, and the web doesn't use it. The section [Backend features the web doesn't use yet](#backend-features-the-web-doesnt-use-yet) lists them.

---

## What's left, in priority order

### P0: needed for the core release

1. **Connect the web admin to the backend's content workflow (FR-07).** 🔄 30 Nov
   - Editing, reordering steps, submitting for review, approving, publishing, retiring and version history are saved only in the browser (`src/features/admin/adminStore.ts`).
   - **Backend:** 🟡 The new revisions system (`/admin/sessions`, `BE/src/revisions/publishing.controller.ts`) covers careers, resources, skills, sources, outlook, pathways, stages, steps and tasks: draft → submit → review → publish, with role checks. The old `content-revisions` module is deprecated, so the web should be connected to the new one.
   - ❌ Still missing:
     - a review queue: `GET /admin/sessions` only returns the caller's own open draft;
     - revision history and restore;
     - **reordering stages, steps and tasks**, which the new system blocks with `SIBLING_REORDER_NOT_SUPPORTED`.
2. **Show sources on every statistic, and complete the entry considerations (FR-02.1, FR-02.2).** 🔄 30 Nov: the frontend part is done, and this now waits only on the backend.
   - **Backend:** 🟡 Sources can be maintained through revisions. ❌ The public career API must send each outlook row's source `name`, `url` and `lastCheckedAt`; it sends only `sourceId`. ❌ It must also return the career's `typicalEducationNote` and `certificationsNote`.
   - **Then on the web:** show the source on each figure and in the footnotes, and add "Typical education" and "Certifications" entries. That also fills Explore's "Typical education", which shows "Not known yet" today.
   - Tracked in [BACKEND-REQUESTS.md](BACKEND-REQUESTS.md) as R-01 and R-02.
3. **Show retired careers properly to learners who saved them (FR-07.4).**
   - My Pathway still loads through `/careers/:id/pathway`, which returns 404 for retired careers.
   - **Backend:** ✅ `GET /pathways/:pathwayId` and the `retired` flag on `/me/pathways` are ready. `fetchPathwayById` now exists in the web code, but nothing calls it.
4. ~~**Keep onboarding input to the browsing session (FR-01.8).**~~ 🔄 Done on `chore/close-prd-gaps`.
5. **Privacy basics (§8).** 🔄 30 Nov
   - The Settings → Privacy and data tab now exists (#85), but it isn't connected:
     - the analytics switch is local state, defaults to "Off", and doesn't change the account or PostHog;
     - "Download my data" does nothing;
     - "Delete my account" is marked "coming soon".
   - There's still no privacy page.
   - **Backend:** ✅ `PATCH /users/me` `analyticsEnabled`. ❌ No delete-account or data-export endpoint.
6. **Analytics deploy settings (FR-09).** 🔄 30 Nov: the web code is done (account ID on events, the missing views tracked, autocapture and session replay off). Two settings remain for whoever manages the environments:
   - set `ANALYTICS_ENABLED=true` (with `POSTHOG_API_KEY`) on the production backend;
   - point the web (`VITE_POSTHOG_PROJECT_TOKEN`, `VITE_POSTHOG_HOST`) and the backend (`POSTHOG_API_KEY`, `POSTHOG_HOST`) at the same PostHog project and region.
7. **Signal roadmap changes to affected users (FR-06.5).** 🔄 30 Nov: the web inbox is connected, so this now waits only on the backend (R-05).
   - **Backend:** 🟡 The in-app inbox exists (`/me/notifications`). ❌ Only feedback notifications are produced, with no roadmap-changed type.
8. **Resource maintenance (FR-04.2, FR-04.4).** 🔄 30 Nov: learners see the rationale and link check date, and reports are tied to the resource. **What's left is part of connecting the admin (item 1):** recording the rationale and check date, and withdrawing or replacing a resource.
   - **Backend:** ✅ Rationale and last-checked date are required. ✅ `WITHDRAWN` can be set through a resource revision. ✅ Feedback accepts resource targets. ❌ No scheduled link checks.
9. ~~**Remove the placeholder numbers** (career hero: 113 topics / 30 projects / 0%).~~ 🔄 Done on `chore/close-prd-gaps`.

### P1: decisions needed before more work

- **FR-13 and FR-14 were built differently from the PRD on purpose (#83).** The Product Lead needs to decide whether to update the PRD or change the code.
  - **Starting point:** set automatically when answers are saved, with no accept or decline.
  - **Retake:** clears ratings, rating history and the starting point.
  - **Ratings:** use a 1–5 scale and are only offered on the skill-check result page.
  - **Career suggestions:** none are made from the assessment.
  - **Backend:** 🟡 Matches the shipped behaviour. Following the PRD needs these changes:
    - stop saving answers from overwriting the starting point;
    - keep ratings when a retake happens;
    - allow 0 and record ratings against a step;
    - add an endpoint to read rating history;
    - add career suggestions.
- **FR-12 opportunities.** 🔄 The web side is done on `chore/close-prd-gaps`. What's left is backend (R-08):
  - an `OPPORTUNITY` feedback target;
  - endpoints to verify, re-check and withdraw listings, then a web admin screen for them;
  - `isSaved` on the detail response;
  - optionally, `careers` on list items.

  Plus a process decision: who verifies listings.
- ~~**FR-11 compare and recommendations.**~~ 🔄 Done on `chore/close-prd-gaps`. Using the compare endpoint's skill match waits on R-06.

---

## Checklist

### FR-01: Onboard and explore the catalogue (P0)

- [x] **🔄 Choose a level before browsing; can change it any time.** Done as agreed in [PRD-UPDATES.md](PRD-UPDATES.md) U-01: the PRD needs updating.
  - Browsing without a level is intended, so the top nav, "Open app" and sign-in open `/careers` directly.
  - "Get started" on the landing page goes to sign-up (`LandingNav.tsx`, `HeroSection.tsx`).
  - The level is optional. It can be set and changed in onboarding, the catalogue's Level filter and the profile.
  - **Backend:** ✅ `GET /careers?level=`; `careerStage` through `PATCH /users/me`.
- [ ] **Partial — Optional education, experience, skills and interests give a filtered catalogue; skipping shows everything.**
  - Only level and one interest filter the list.
  - Education, experience, skills and goals are collected but unused.
  - Field of study, job type and the goals options come from mock data (`src/features/catalog/onboarding.mock.ts`).
  - After skipping, the catalogue opens on the level-filtered tab.
  - **Backend:** 🟡 Filters by `level` and one `interest`. No ranking by education, experience or skills.
- [x] Browse the published catalogue and open a career on the web (`/careers`, `/explore`).
  - **Backend:** ✅ Public `GET /careers` and `GET /careers/:id`.
- [x] Cards show a title and description; only published careers appear.
  - **Backend:** ✅ Only published careers are returned.
- [x] **🔄 Loading, error and empty states explain what's happening and offer an action.**
  - Errors offer "Try again".
  - Filter misses offer "See all careers" (catalogue) or "Clear filters" (Explore).
  - An empty catalogue says so and offers "Check again", on both `/careers` and `/explore` (`CatalogueEmptyState.tsx`, `ExplorePage.tsx`).
  - Loading shows visible "Loading careers…" text.
  - **Backend:** ➖ Not needed.
- [x] Retired careers are excluded from new selection.
  - **Backend:** ✅ Left out of the list; 404 on detail.
- [x] Onboarding doesn't need an account.
  - **Backend:** ✅ Public endpoints.
- [x] **🔄 Onboarding input isn't kept after the session or carried into the account.**
  - Onboarding answers are cleared when someone signs in, signs up, signs out or their session expires (`src/lib/stores/onboardingSessionSync.ts`). A reload while signed in keeps them.
  - A signed-in catalogue starts from the level and first career interest saved on the profile.
  - The profile saves Level, Education (level of study, course, school), Experience (work experience, internships) and Career interests to the account. Its "Coming soon" sections are gone.
  - Note: for signed-in users, the onboarding skills step still adds skills to the profile. This counts as profile setup.
  - **Backend:** ✅ `PATCH /users/me` accepts every profile field.

### FR-02: Understand a career and its outlook (P0)

- [ ] **Partial — Details include a summary, work activities, entry considerations, a linked roadmap and outlook.** 🔄 30 Nov: **waiting on the backend only.**
  - Done:
    - **Role summary:** required for publishing, so it's never empty.
    - **Work activities:** shown.
    - **Linked roadmap:** "View roadmap" on the career page (`/careers/:id`) and "Begin roadmap" on `/details`.
    - **Outlook:** shown.
  - Missing: entry considerations are built from key skills, course titles and certification titles, but not the "how people get in" notes. For example, Backend Developer has "Typical education: Degree in computing, related field, or equivalent bootcamp/self-study experience" and "Certifications: Rarely required…", and neither is shown.
  - **Backend:** ❌ `typicalEducationNote` and `certificationsNote` are stored but not returned by `GET /careers/:id`.
- [ ] **Partial — Every statistic shows its source, period, geography and meaning.** 🔄 30 Nov: **waiting on the backend for the source only.**
  - **Meaning:** each figure now says what it means, for example "Median pay: half of workers earn more, half earn less", "Middle half of pay: the 25th to the 75th percentile" or "Projected change in jobs, 2023–2033". Explore labels the median visibly (`careerDetail.utils.ts` `STAT_MEANING`).
  - **Pay period:** a missing one shows as "Pay period unspecified" instead of "year".
  - **Gross/net and experience level:** shown as "unspecified" when missing, on the detail page, Explore and Compare.
  - **Footnotes:** Explore's and Compare's no longer claim to show sources and check dates.
  - **The source is still never shown.**
  - **Backend:** ❌ Only `sourceId` is sent. The source's `name`, `url` and `lastCheckedAt` are needed.
- [x] **🔄 Medians, bands and projections keep their source's meaning.**
  - Demand shows the API's own level ("Medium", not "Moderate").
  - The growth label uses the projection's years ("Projected employment growth, 2023–2033") instead of a hard-coded "10-year".
  - Employment values are thousands of jobs, as agreed with the backend. The API has no unit field.
  - **Backend:** ✅ Agreed: employment values are thousands of jobs.
- [x] **🔄 Missing values show "unavailable"; geographies aren't blended.**
  - Salary rows without a currency are kept: the figures show "Unavailable" with "Currency unspecified".
  - Demand and growth rows with no value show "Unavailable".
  - The Pay and Job outlook groups say so when empty instead of disappearing.
  - Explore shows one job-outlook card per place, not just the first projection and demand row.
  - **Backend:** ✅ Values are nullable, and each row has its own geography.
- [x] No salary trend chart. Pay and growth are shown separately.
  - **Backend:** ✅ Separate types.
- [x] Career details are viewable without any onboarding input.
  - **Backend:** ✅ Public endpoints.

### FR-03: Follow a roadmap (P0)

- [ ] **Partial — Every published career has ordered, stable steps.** 🔄 30 Nov: **backend only**, see [BACKEND-REQUESTS.md](BACKEND-REQUESTS.md) R-03.
  - Steps have stable UUIDs and a unique order in each pathway, and revisions never change a step's ID.
  - Not enforced: the old content workflow refused to publish a career with no steps (`NO_PATHWAY_STEPS`). The new revisions system dropped that check, so a career could go live with no roadmap. The web would show "Roadmap coming soon".
  - On staging, all 6 published careers have steps, so no learner is affected today.
  - **Backend:** 🟡 ❌ Bring back the `NO_PATHWAY_STEPS` check when publishing.
- [x] Each step shows its objective, prerequisites (when there are any) and expected activity.
  - **Backend:** ✅ Required fields. `prerequisites` is free text.
- [x] Time estimates are shown only with their assumptions.
  - **Backend:** ➖ No step-level estimates; optional in the PRD.
- [x] Later steps can be opened, and nothing blocks completing steps out of order.
  - **Backend:** ✅ No order checks.

### FR-04: Open curated learning resources (P0)

- [ ] **Partial — Resources show title, provider, link and cost; certification cost is shown separately.** 🔄 30 Nov: **waiting on the backend only**, see [BACKEND-REQUESTS.md](BACKEND-REQUESTS.md) R-04.
  - Done: title, provider, link and a free/paid/unknown label.
  - Only courses say "Course: free" or "Course: paid", which sets course access apart from a certification's cost. Articles, videos and books just say "Free" or "Paid" (`costLabelFor` in `src/features/resources/resources.utils.ts`).
  - Certification cost is shown separately, as "Certification: …".
  - Paid resources sit in an optional "paid courses to go further" card that a step's progress doesn't depend on. The PRD allows that, so it isn't a gap.
  - Missing: the certification cost has no currency.
  - **Backend:** ❌ `certificationCost` has no currency field (R-04).
- [ ] **Partial — A reviewer records why each resource belongs and when its link was last checked.** 🔄 30 Nov: **showing them is done; recording them waits on FR-07.**
  - Learners now see **"Why this resource"** (the curation rationale) and **"Link last checked {date}"**, both in My Pathway's resource page and on the public resource card.
  - My Pathway takes the rationale from the career pathway it already loads, because `/pathways/:id/resources/:rid` doesn't return it.
  - Missing: the web admin can't record either field. Its edits are saved only in the browser (FR-07.1).
  - **Backend:** ✅ `curationRationale` and `lastCheckedDate` are required, returned by `GET /careers/:id/pathway`, and editable through the resource revision type.
- [x] External links open in a new tab, the user can get back, and opening a link doesn't mark anything complete.
  - **Backend:** ✅ Read-only. ❌ No scheduled link checks.
  - **Process:** check links by hand. The admin copy still claims weekly checks.
- [ ] **Partial — Broken resources can be reported and withdrawn or replaced.** 🔄 30 Nov: **reporting is done; withdrawing and replacing wait on FR-07.**
  - Reports from a resource now file against that resource: `targetType: RESOURCE`, or `CERTIFICATION` for a certification, with its `targetId`. Before, they were filed against the career with the name in the message text (`reportItemFor` in `resources.utils.ts`; `ReportIssueDialog` `item`).
  - Missing: the web admin can't withdraw or replace a resource. Its edits are saved only in the browser (FR-07.1).
  - **Backend:** ✅ Feedback accepts resource and certification targets. ✅ A resource revision can set `status` to `WITHDRAWN` or change its link (`BE/src/revisions/strategies/resource/resource.config.ts`).

### FR-05: Authenticate and save a pathway (P0)

- [x] Sign up, email verification, sign in (including Google), sign out and password reset.
  - **Backend:** ✅ Ready. ❌ No delete-account endpoint (see §8).
- [x] Saving requires an account; browsing doesn't.
  - **Backend:** ✅ Ready.
- [x] One active pathway; switching keeps earlier progress.
  - **Backend:** ✅ Ready.
- [x] Progress is stored on the server, and every read and write is limited to the signed-in user's own data.
  - **Backend:** ✅ Ready.

### FR-06: Maintain self-reported progress (P0)

- [x] **🔄 30 Nov — Step state survives sign-out, reload and the other client.**
  - Since #86, step, resource, task and checklist completion are all saved on the server (`src/lib/api/pathways.api.ts`).
  - The browser keeps only unconfirmed or failed ticks (`resourceTicks.store.ts`).
  - Skill Check answers in progress stay on the device until it's finished, as designed.
  - **Backend:** ✅ `PUT /pathways/:pathwayId/steps/:stepId/completion`, `.../resources/:resourceId/completion`, `.../tasks/:taskId/completion`, and checklist items.
- [x] **🔄 Progress counts current steps; the next step follows the published order or an accepted start.**
  - Every pathway now uses the step the server suggests next, not just the active one.
    - Saved pathways that aren't active read it from `GET /pathways/:pathwayId/progress`, on the overview and on the My Pathway cards (`useCareerPathwayData.ts`, `usePathwayCards.ts`).
    - If that read fails, they fall back to the step after those completed.
  - "Start/Continue step N" opens the Resources tab on step N (`?step=`, `StartStepButton.tsx`).
  - "Next step" after completing a step goes to the server's suggestion from the completion response, not simply the following step (`ResourcesScreen.tsx`).
  - **Backend:** ✅ `nextStepId` on the active pathway, the per-pathway progress read and the step-completion response.
- [x] Save failures are shown, and retrying doesn't double-count. 🔄 The failure banner now describes a failed request, or says to start tracking the pathway.
  - **Backend:** ✅ Idempotent; XP is awarded once.
- [x] **🔄 Progress is labelled self-reported.**
  - My Pathway was already labelled.
  - The dashboard's Current Progress now says "Self-reported: the steps you have marked complete."
  - The career hero shows the person's own progress as "Your progress", marked "Self-reported", and only when they've saved the career. The hard-coded "113 Topics / 30 Projects / 0%" is replaced by the career's real step and resource counts (`careerHero.placeholders.ts`, `useCareerHeroMeta.ts`).
  - **Backend:** ✅ `topicCount` and `resourceCount` on the career; progress from `/me/pathways`.
- [ ] **Partial — Content updates keep progress, and changed roadmaps are signalled.** 🔄 30 Nov: **web inbox done; waiting on the backend**, see [BACKEND-REQUESTS.md](BACKEND-REQUESTS.md) R-05.
  - Progress is kept through content updates.
  - The notifications bell and `/notifications` page now show the inbox from the API: unread count (checked every minute), mark one or all as read, and loading older notifications. Roadmap notifications already have their own icon.
  - Missing: the backend sends no roadmap-changed notification.
  - **Backend:** ✅ Step IDs are kept. ✅ In-app inbox at `/me/notifications`. ❌ No roadmap-changed notification: types are only `FEEDBACK_REPLIED` and `FEEDBACK_RESOLVED` (R-05).
- [x] Nothing claims offline editing or verified completion.
  - **Backend:** ➖ Not needed.

### FR-07: Maintain and publish content (P0)

- [ ] **Partial — Staff can edit careers, reorder steps, maintain resources and sources, publish and retire.** 🔄 30 Nov
  - Creating, listing, viewing and deleting careers use the server.
  - Editing, reordering, submitting, reviewing, publishing and retiring are **browser-only**.
  - **Backend:** 🟡 The new revisions system (`/admin/sessions`) covers careers, resources, skills, sources, outlook, pathways, stages, steps and tasks, and the old module is deprecated. Retiring a career is still `BE/src/catalog/careers/admin.controller.ts`. ❌ **Reordering stages, steps and tasks is blocked** (`SIBLING_REORDER_NOT_SUPPORTED`).
- [ ] **Partial — Permissions are enforced by the backend, and publishing requires a recorded review.** 🔄 30 Nov
  - The web "Publish" button skips review.
  - **Backend:** ✅ Role checks per route (Editor, Reviewer, Publisher). ❌ No review queue: `GET /admin/sessions` returns only the caller's own open draft.
- [ ] **Partial — Published entries record the reviewer, date and version; a bad update can be restored.**
  - The History tab shows sample data.
  - **Backend:** 🟡 `GET /admin/sessions/:sessionId/snapshots` shows a session's snapshots. ❌ No history across sessions, and no restore.
- [ ] **Partial — A retired career is hidden from new selection, and existing users keep their progress and see that it's retired.**
  - The web never shows "retired", and My Pathway shows "Roadmap coming soon" for a retired career.
  - **Backend:** ✅ Progress is kept, and `GET /pathways/:pathwayId` serves saved retired pathways.
- [ ] **Process — Content owner accountable for checking sources and links.**
  - **Backend:** ✅ **New:** `Source.lastCheckedAt` and `Resource.lastCheckedDate` can be updated through revisions.

### FR-08: Collect actionable feedback (P0)

- [x] "Report a problem" is reachable from the account menu, the top nav, and career, roadmap, step and resource screens.
  - **Backend:** ✅ `POST /feedback`. 🔄 It now records the signed-in submitter.
- [x] **🔄 Reports carry enough context; contact details are optional.**
  - Reports about one item now file against that item: a resource or certification, a roadmap step (`PATHWAY_STEP`), a roadmap (`PATHWAY`) or a practice task (`TASK`), each with its ID.
  - Career-level and "Pay and job outlook" reports stay against the career, since they cover the whole section.
  - The contact email starts empty and is never pre-filled. Signed-in learners are told the reply comes to their notifications, so an email is only for a copy by email.
  - **Backend:** ✅ Accepts `targetType`/`targetId`, records the signed-in submitter, and notifies them of a reply.
- [x] Clear success and failure states, and the admin Reports view uses the server.
  - **Backend:** ✅ Admin endpoints. 🔄 **New:** the submitter is notified in-app and by email when a report gets a reply or is resolved. The web doesn't show the inbox yet.
  - **Process:** name who reviews reports and how often.

### FR-09: Observe usage and failures (P0)

- [x] **🔄 Minimum events: career viewed, roadmap viewed, resource opened, pathway saved, step completion changed.** Done in code; **two deploy settings are needed before the data is usable** (below).
  - **Web:** sends `career_viewed` (now also from Explore's career page), `career_detail_viewed`, `roadmap_viewed` (now also from the My Pathway overview) and `resource_opened`.
  - **Joining web and server events:** web events now carry the account ID. `identify(user.id)` runs on sign-in, sign-up and session restore, even if analytics is turned on later, and `reset` runs on sign-out or session expiry (`src/lib/monitoring/analyticsUser.ts`). That's the same ID the backend uses for `pathway_saved` and `step_completion_changed`.
  - **Deploy settings:**
    - production must set `ANALYTICS_ENABLED=true` on the backend;
    - the web and backend must point at the **same PostHog project**. The defaults differ today: web US, backend EU.
  - **Backend:** 🟡 Server events off by default. It also sends `revision_session_*` events for content work.
- [x] Sentry error logging in the frontend and the backend.
  - **Backend:** ✅ Ready.
  - **Process:** configure a DSN for each environment.
- [x] **🔄 No passwords, tokens or unnecessary personal data collected.**
  - PostHog autocapture and session replay are now off. Only the named events and page views are recorded (`analyticsConfig.ts`).
  - `identify` takes only the account ID, never an email or name.
  - Tokens are still scrubbed before sending.
  - **Backend:** ✅ Redaction in place. The feedback logs leave out the note body and email.
- [x] Resource opens aren't described as completed learning.
  - **Backend:** ➖ Not needed.

### FR-10: Self-reported skill gaps (P1)

- [x] The user marks each skill Have / Not yet / Not sure and sees their gaps.
  - **Backend:** ✅ Ready.
- [x] **🔄 The result explains it's self-reported and links gaps to roadmap steps.**
  - The self-report notice is shown.
  - Each gap's "Step N · title" now links to that step in My Pathway (`/my-pathway/$careerId/resources?step=…`, `SkillGapList.tsx`). Skill Check covers the active pathway, so the link always opens.
  - **Backend:** ✅ `stepId` is sent.
- [x] No percentage on the web, and answers can be edited.
  - **Backend:** 🟡 Not a web gap today, but two backend behaviours conflict with this requirement:
    - `GET /careers/compare` returns a `skillMatch.percentage`, and counts every skill row as matched, including skills marked "Not yet" or "Not sure" (`career-comparison.service.ts`, `findUserSkillIds`).
    - The assessment save response counts only "Not yet" as a gap, while the web also counts "Not sure".

### FR-11: Compare and recommend careers (P1)

- [x] **🔄 Two careers compared on the same fields, with missing or incomparable data marked.**
  - Compare now loads `GET /careers/compare` for pay and hiring demand.
    - Each career shows the backend's chosen pay figure (entry-level, else the earliest) and its demand, each with place, period and **source** (linked when it has an address).
    - When the backend says the two can't be compared, the row says so and why, e.g. "Not directly comparable: different region and currency." (`mismatchNote` in `compare.utils.ts`).
    - A missing figure says "Unavailable" in its cell.
  - Employment growth still comes from each career's own outlook, since the compare endpoint doesn't return it.
  - The endpoint's `skillMatch` isn't used until R-06 is fixed.
  - **Backend:** ✅ Comparability reasons and sources. 🟡 `skillMatch` counts skills the user doesn't have, and has a percentage (R-06).
- [x] **🔄 Recommendations explain why and allow free exploration.**
  - The "Recommended" tab says why: "Recommended because they match your level, Recent graduate, and your interest, Software." It points to the filters to change them, with a link to see all careers (`Catalogue.tsx`).
  - That fully explains today's rule, which is only level plus interest.
  - **Backend:** ➖ Not needed for the current rule. Skill-based recommendations would need backend logic; none is planned.

### FR-12: Surface opportunities (P1)

- [x] **🔄 Listings show provider, source link, eligibility, geography, career tags and a deadline (or "unknown").**
  - **Already shown:** provider and location.
  - **Eligibility:** "Who it is for" now lists the backend's `audience`.
  - **Career tags:** "Related careers" links to each career, on open and closed listings (`ListingFacts.tsx`).
  - **Deadline:** listing pages and directory cards show "Applications close {date}", or **"Deadline not announced"** when there's none. The directory only lists a listing without a deadline when the backend marks it unknown.
  - **Source link:** the Apply button on open listings, and "View the original listing" on closed ones.
  - **Bugs fixed:**
    - a missing pay or start date reads "not given", never blank or 1 Jan 1970;
    - closed dates are formatted, not raw ISO;
    - the web's status type includes `CLOSING_SOON` and `ROLLING`.
  - **Backend:** ✅ Sends all of these on the detail response. 🟡 Optional: career tags on list cards (R-08).
- [ ] **Partial — Expired listings are hidden and can be reported; a reviewer verifies them.** 🔄 30 Nov: **reporting done; verification waits on the backend** (R-08).
  - Expired listings are hidden by the backend.
  - "Report a problem" is on every listing, open and closed. It files as general feedback naming the listing and its link, until the backend adds an opportunity target.
  - Missing: no one can verify, re-check or withdraw a listing. There's no endpoint, and no admin screen for opportunities.
  - **Backend:** ✅ Only verified, unexpired listings are listed. ❌ No `OPPORTUNITY` feedback target. ❌ No verification endpoint (R-08).
  - **Process:** name who verifies listings.
- [x] Applications happen externally, with no in-app tracking.
  - **Backend:** ✅ Ready.

### FR-13: Skills assessment and headstart (P1)

- [x] Optional, and labelled self-reported, not a test.
  - **Backend:** ✅ Ready.
- [ ] **Not done — Suggest careers from the answers, explaining which skills contributed.**
  - **Backend:** ❌ No career-suggestion endpoint.
- [x] A starting step is suggested with a reason. The reason is generic.
  - **Backend:** 🟡 The response doesn't name the skill that set the start.
- [ ] **Not done (differs from the PRD) — Accept or decline the starting point.**
  - **Backend:** 🟡 The starting-point endpoint exists, but saving answers overwrites the start.
- [x] A headstart never marks steps complete, and earlier steps stay open.
  - **Backend:** ✅ Ready.
- [ ] **Partial — The result and starting point are labelled as suggestions.** The start is shown as "Your starting point".
  - **Backend:** ➖ Not needed.
- [ ] **Not done (differs from the PRD) — A retake keeps completions and the accepted start.**
  - **Backend:** ❌ A retake wipes ratings, rating history and the starting point.

### FR-14: Post-step skill ratings (P1)

- [ ] **Not done (differs from the PRD) — Optional 0–5 rating after completing a step.**
  - **Backend:** ❌ Ratings are 1–5 and only for skills marked Have.
- [ ] **Partial — Each level has a plain-language description.**
  - **Backend:** ❌ The DTO rejects 0.
- [ ] **Partial — "Not sure" is stored separately from 0.**
  - **Backend:** 🟡 `NOT_SURE` is a separate status, but there's no 0.
- [x] Ratings are presented as the user's own view.
  - **Backend:** ➖ Not needed.
- [ ] **Not done — Change over time is shown, with the first rating as a baseline.**
  - **Backend:** 🟡 ❌ History is written but can't be read.
- [ ] **Not done — "Not enough ratings yet" fallback.**
  - **Backend:** ❌ No trend or history endpoint.
- [ ] **Not done (differs from the PRD) — A retake doesn't change earlier ratings.**
  - **Backend:** ❌ A retake deletes them.

---

## §8 Quality requirements (web)

- [ ] **Privacy — Not done.** 🔄 30 Nov
  - Settings → Privacy and data exists (#85, `src/features/settings/components/PrivacyTab.tsx`):
    - "Download my data" does nothing;
    - "Delete my account" is marked "coming soon".
  - There's no privacy page, and sign-up's "Terms and Privacy Policy" isn't a link.
  - **Backend:** ❌ No delete-account or data-export endpoint.
- [ ] **Analytics consent — Partial.** 🔄 30 Nov
  - The analytics notice now points to a real Settings screen.
  - **The switch there is local state that starts at "Off".** It doesn't read or change the account setting or PostHog, so it can show "Off" while analytics is on.
  - **Backend:** ✅ `PATCH /users/me` `analyticsEnabled`. 🟡 It defaults to `true`, which makes it opt-out.
- [ ] **Accessibility — Partial (not a full audit).** Missing: a skip-to-content link and focus handling in the analytics notice. Some inputs remove the focus outline.
  - **Backend:** ➖ Not needed.
- [x] **Connectivity:** requests retry, and core screens offer "Try again".
  - **Backend:** ➖ Not needed.
- [ ] **Process — Compatibility, performance targets and distribution:** not set.
  - **Backend:** ➖ Not needed.

---

## Other gaps found

- **Settings page isn't connected (#85).** 🔄 30 Nov
  - Change email, change password, notification preferences, the analytics switch and data download are UI only, by design until the endpoints exist (see the PR description).
  - **Backend:** ✅ Notification preferences: `GET /me/notification-preferences`, `PATCH /me/notification-preferences/:category`. ✅ Analytics: `PATCH /users/me`. ❌ No endpoints to change the password while signed in or to change email. ❌ No data export or account deletion.
- ~~**Notifications bell is always empty (#79).**~~ 🔄 Fixed on `chore/close-prd-gaps`: the bell and page show the inbox. The Settings page's Notifications tab (#85) still doesn't save preferences.
  - **Backend:** ✅ Inbox and preference endpoints. Only feedback notifications are produced so far.
- **Hard-coded content:**
  - 🔄 Fixed: the career hero's "113 topics, 30 projects, 0%".
  - My Pathway cards always show `xp: 0`.
  - The landing page's career folders aren't in the catalogue.
  - **Backend:** ✅ `topicCount` and `resourceCount` are sent, and XP is on `/me/dashboard`.
- **Career detail is missing `levels` and `slug`.**
  - **Backend:** ❌ Not in the response.
- **Misleading copy:** "reviewed by our content team" on every career, "We check the link every week", and Explore's footnote about sources. 🔄 "Only you see it" on ticks is accurate now that ticks are saved to the account.
  - **Backend:** ➖ Copy only.
- ~~**Opportunities:** a null start date would show as 1 Jan 1970, and the web's status types are missing `CLOSING_SOON` and `ROLLING`.~~ 🔄 Fixed on `chore/close-prd-gaps`. Still open: on a listing's own page, "Save for later" doesn't know if it's saved (no `isSaved` on the detail response, R-08).
  - **Backend:** ✅ Web-only fixes.
- **Staff roles:** the team page's edit and remove actions are browser-only, and a demotion takes up to 15 minutes to apply.
  - **Backend:** ❌ No role-change endpoint.
- **Analytics hosts differ:** the web defaults to PostHog US, the backend to PostHog EU. They must use the same project for web and server events to join up (see "What's left", item 6).
  - **Backend:** 🟡 Configuration only.
- **Dead code:** `src/lib/api/roadmapPreview.api.ts` is still unused, and so is `fetchPathwayById`, added in #86. (`fetchPathwayProgress` is now used.)
- **Performance:** Explore sends one detail request per career card.

## Beyond the PRD

🔄 30 Nov: **stage quizzes and practice tasks** (#86) are built on the web and backed by the API. The PRD doesn't mention them, so they aren't counted. The Product Lead may want to add them to the PRD (§13, step 6).

## Backend features the web doesn't use yet

Wiring these in would close several gaps above without backend work:

| Endpoint | Closes |
|---|---|
| `GET /pathways/:pathwayId` (client exists as `fetchPathwayById`) | Retired-career view (FR-07.4) |
| `PUT /me/pathways/:careerId/starting-point` | Part of accept/decline (FR-13.4) |
| `/admin/sessions` revisions API; career `retire` | Content workflow (FR-07); withdrawing resources (FR-04.4) |
| `PATCH /users/me` `analyticsEnabled` | Settings analytics switch (§8). 🔄 The profile fields are now used (FR-01.8). |
| 🔄 `GET`/`PATCH /me/notification-preferences` | Settings Notifications tab (#85) |
| Admin feedback notes | Reviewer notes on reports (FR-08.3) |
| `GET /me/opportunities` | A saved-opportunities list |

🔄 No longer in this list:
- resource completion, pathway tasks and stage quizzes, used since #86;
- the per-pathway progress read, the notifications inbox, feedback targets and `GET /careers/compare`, used on `chore/close-prd-gaps`.

## Not covered by this audit

- **Mobile app:** the PRD expects web and mobile to share the core journey (§4, FR-01, FR-05, FR-06).
- **Content and process items:**
  - the career list and the five-career cap (D-02);
  - choosing a data provider (D-03);
  - reviewer sign-off on content;
  - user research and the §9 success measures.
- **Production configuration:** Sentry DSNs per environment, `ANALYTICS_ENABLED`, and PostHog keys.
