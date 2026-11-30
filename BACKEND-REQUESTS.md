# Backend requests from the PRD audit

These are changes the frontend needs from the backend to close gaps in [PRD-AUDIT.md](PRD-AUDIT.md). Each request names the PRD requirement it closes, what the API sends today, what we're asking for, and what the frontend does once it lands.

**Adding a request:** give it the next `R-` number, add it to the index, and fill in every section. When it ships, mark it ✅ with the backend PR number, and update the audit item.

| ID | Request | PRD | Endpoint | Status |
|---|---|---|---|---|
| R-01 | Return the career's education and certification notes | FR-02.1 | `GET /careers/:id` | Open |
| R-02 | Return the source's name, link and check date with each outlook figure | FR-02.2 | `GET /careers/:id` | Open |
| R-03 | Refuse to publish a career with no roadmap steps | FR-03.1 | `POST /admin/sessions/:sessionId/publish` | Open |
| R-04 | Give a certification's cost a currency | FR-04.1 | Resource schema; `GET /careers/:id/pathway`, `/pathways/:id/resources` | Open |
| R-05 | Notify learners when a roadmap they saved changes | FR-06.5 | Publishing (`/admin/sessions/:sessionId/publish`); `GET /me/notifications` | Open |
| R-06 | Count only skills the user has in the compare skill match, and drop the percentage | FR-10.3, FR-11 | `GET /careers/compare` | Open |
| R-07 | Count "Not sure" answers as gaps in the assessment save response | FR-10.1 | `PUT /me/skills/assessment` | Open |
| R-08 | Let listings be reported, verified and withdrawn | FR-12.2 (and FR-12.1) | `POST /feedback`; new admin opportunity endpoints; `GET /opportunities[/:id]` | Open |

---

## R-01: Return the career's education and certification notes

**PRD:** FR-02, first criterion: "Details contain a role summary, example work activities, **entry considerations**, linked roadmap, and available salary/outlook information."

**Today:** `Career.typicalEducationNote` and `Career.certificationsNote` are stored and editable through the revisions system, but `GET /careers/:id` doesn't return them. `CareerOverviewDto` has `title`, `description`, `roleSummary`, `exampleActivities`, `imageUrl`, `skills`, `topicCount` and `resourceCount`. The mapper is `src/catalog/careers/mappers/career.mappers.ts`.

As a result, the web builds "entry considerations" only from key skills and course and certification titles. It can't say how people usually get into the role. Explore's "Typical education" always shows "Not known yet".

**Request:** add both notes to `overview` in the `GET /careers/:id` response:

```jsonc
"overview": {
  "title": "Backend Engineer",
  "roleSummary": "Designs, builds, and maintains server-side applications…",
  // …existing fields…
  "typicalEducationNote": "Degree in computing, related field, or equivalent bootcamp/self-study experience.",
  "certificationsNote": "Rarely required. A strong portfolio and practical experience matter more."
}
```

- Both are `string | null`, with `null` when the career has no note. The change only adds fields, so existing clients aren't affected.
- Please update the OpenAPI baseline.

**Frontend follow-up:**
- Add "Typical education" and a certifications note to the career's entry considerations on `/careers/:id/details`.
- Fill Explore's "Typical education".
- Show "Not known yet" only when the note is `null`.

**Done when:** `GET /careers/:id` returns both fields for a published career. A seeded career with notes, such as Backend Engineer, returns them as stored.

---

## R-02: Return the source's name, link and check date with each outlook figure

**PRD:**
- **FR-02, second criterion:** "Each displayed statistic includes **source**, relevant period, geography, and meaning."
- **§7, Outlook/pay observation:** each observation needs a "source URL" and a "last review date".

**Today:**
- Each item in the `projection` array (`OutlookItemDto`) has only `sourceId`.
- The `Source` table already holds `name`, `url` and `lastCheckedAt`, and sources can be edited through the revisions system (`SOURCE` strategy).
- There's no public endpoint that turns a `sourceId` into a name or link.
- So the web shows each figure's period, place and meaning, but **never its source**. Explore's and Compare's footnotes had to drop their claim that every figure shows its source and check date.

**Request:** add a `source` object to each outlook item, keeping `sourceId` so existing clients aren't affected:

```jsonc
// Example values, for the shape only.
"projection": [
  {
    "id": "…",
    "type": "SALARY",
    "geography": "United States",
    "sourceId": "9d1c…",
    "source": {
      "id": "9d1c…",
      "name": "U.S. Bureau of Labor Statistics, Occupational Outlook Handbook",
      "url": "https://www.bls.gov/ooh/…",
      "lastCheckedAt": "2026-10-14T00:00:00.000Z"
    },
    "period": "May 2024",
    "median": "133080.00"
    // …existing fields…
  }
]
```

- `source` is `null` when `sourceId` is `null`. `url` and `lastCheckedAt` are each `null` when not recorded.
- **Why include it in the response:** this avoids a separate public sources endpoint and an extra request for each figure, since a career's figures usually share one or two sources.
- **Please also:**
  - add the same `source` object to the outlook figures in `GET /careers/compare`, so Compare can show sources if it moves to that endpoint;
  - update the OpenAPI baseline.

**Frontend follow-up:**
- Show the source's name, linked to its URL, and "checked {date}" on every figure on the career detail page, Explore and Compare.
- Put back the footnote line saying each figure shows its source and the date it was checked.

**Done when:** every outlook item with a `sourceId` returns its source's `name`, plus `url` and `lastCheckedAt` when they're recorded.

---

## R-03: Refuse to publish a career with no roadmap steps

**PRD:** FR-03, first criterion: "**Each published career** has an ordered set of stable, uniquely identified steps." Also §9: every published career has "an ordered roadmap".

**Today:**
- **Old workflow:** the deprecated content-revisions module blocked this. Publishing a career with no steps failed with `NO_PATHWAY_STEPS` ("Career must have at least one pathway step", in `src/catalog/content-revisions/career-snapshot.plan.ts`).
- **New workflow:** the revisions system (`src/revisions/`) has no such check.
  - The career's consistency check now only looks for duplicate skills (`strategies/career/career.consistency.ts`).
  - Publishing a session that created a career sets it to `PUBLISHED` whatever the pathway contains (`publishing.service.ts`, step 5).
- **On staging:** all 6 published careers have steps (2 to 4 each), so no learner is affected yet. This is a safeguard that was lost in the move.

**Request:** when a publish would leave a career `PUBLISHED`, block it unless the career has a pathway with at least one step, counting what the session itself adds.
- **Blocker:** use `NO_PATHWAY_STEPS` again, so the admin UI can show the same message as before.
- **Covers both:** publishing a new career, and a later publish that would remove its last step.

**Frontend follow-up:** none needed for learners. The career page already shows "Roadmap coming soon" if it ever happens. Once the web admin uses `/admin/sessions` (FR-07), it shows the blocker message like any other.

**Done when:** publishing a session for a career with no steps fails with `NO_PATHWAY_STEPS`, and publishing one that adds at least one step succeeds.

---

## R-04: Give a certification's cost a currency

**PRD:** FR-04, first criterion: "Steps link to relevant resources with title, provider, destination, and free/paid/unknown cost label. **Certification or exam costs are distinguished from course access** where known." Also §7: Resource needs "cost label, certification notes".

**Today:**
- `Resource.certificationCost` is a `Decimal` with no currency.
- It's returned as a bare string, such as `"150.00"`, by:
  - `GET /careers/:id/pathway`;
  - the `/pathways/:pathwayId/resources` reads;
  - the resource revision strategy.
- So the web can only show "Certification: 150.00": it can't tell whether that's US dollars, naira or pounds, and can't format it as money.

**Request:** store and return a currency alongside the cost:
- **Schema:** add `certificationCurrency String?` to `Resource`, an ISO 4217 code such as `"USD"` or `"NGN"`.
- **Rule:** it's required when `certificationCost` is set.
- **Responses:** return it next to `certificationCost` wherever that field is returned today.
- **Revisions:** make it editable through the `RESOURCE` revision strategy, validated as a three-letter code.
- **OpenAPI:** update the baseline.

```jsonc
{
  "id": "…",
  "type": "CERTIFICATION",
  "costStatus": "PAID",
  "certificationCost": "150.00",
  "certificationCurrency": "USD"
}
```

**Frontend follow-up:**
- Format the cost as money, e.g. "Certification exam: $150", on the public resource card and in My Pathway.
- Show "currency unspecified" when the currency is missing.

**Done when:** every resource with a `certificationCost` returns its `certificationCurrency`, and existing seeded costs have one set.

---

## R-05: Notify learners when a roadmap they saved changes

**PRD:** FR-06, fifth criterion: "Content updates preserve completion for unchanged step IDs. Removed steps do not remain in the current denominator; newly added steps begin incomplete. **A changed roadmap is signalled to affected users.**"

**Today:**
- **Already right:** progress is kept through content updates. Step IDs don't change, removed steps leave the count, and new steps start incomplete.
- **The inbox exists:** `GET /me/notifications`, the unread count and mark-as-read (#176, #177).
- **The notification preferences exist** (#181). They include a `ROADMAP_UPDATES` category.
- **No roadmap notification is ever sent.**
  - `NotificationType` has only `FEEDBACK_REPLIED` and `FEEDBACK_RESOLVED`.
  - `NotificationDispatcher` has only `feedbackReplied` and `feedbackResolved`.
  - Nothing sends anything in the `ROADMAP_UPDATES` category.
- **On the web:** since this branch, the bell and `/notifications` page show the inbox. They show a roadmap notification as soon as the backend sends one, with its own icon (any notification in `ROADMAP_UPDATES` gets it).

**Request:** when a publish changes a pathway's steps, notify every user who has saved that career.
- **Counts as a change:** a step added, removed or reordered, or a step's title, objective or expected activity edited. Changes to resources alone could be left out, or grouped; the backend team's call.
- **New type:** `ROADMAP_UPDATED`, in the `ROADMAP_UPDATES` category, with the users' `ROADMAP_UPDATES` preference applied (in-app and email) as the feedback notifications do.
- **Target:** `targetType: "PATHWAY"` and `targetId: <pathwayId>`, so the web can link to the career's My Pathway.
  - Include the career ID, either in the target or as a `careerId` field, because the web routes My Pathway by career.
- **One per publish:** send one notification per user per publish, not one per changed step.
- **Wording:** something like "{Career} roadmap updated" / "We changed some steps in your {Career} roadmap. Your progress is saved." The second line matters, because the PRD says a change mustn't suggest earlier learning was wasted.
- **Retired careers:** don't notify users who saved a career that's been retired.

**Frontend follow-up:**
- Make a roadmap notification open that career's My Pathway overview, once the target is there.
- Nothing else: the icon and the inbox are already in place.

**Done when:** publishing a change to a pathway's steps creates one unread `ROADMAP_UPDATED` notification for each user who saved that career and hasn't turned the category off. Publishing again with no step changes creates none.

---

## R-06: Count only skills the user has in the compare skill match, and drop the percentage

**PRD:**
- **FR-10, third criterion:** "**No match percentage** implies a validated aptitude, readiness, or employability score."
- **FR-11:** comparison must use consistent fields and stay transparent.
- **FR-10, first criterion:** skills are the ones a user "believes they have".

**Today:**
- **The match counts skills the user doesn't have.** `skillMatch` in `GET /careers/compare` is built from `findUserSkillIds` (`src/catalog/careers/comparison/career-comparison.service.ts`), which returns **every** `UserSkill` row for the user, whatever its status. A skill the user marked "Not yet" (`DONT_HAVE`) or "Not sure" (`NOT_SURE`) in Skill Check counts as matched. Someone who answered "Not yet" to every skill can get a high match.
- **The match is a percentage.** `skillMatch.percentage` is `matchedRequiredSkills.length / requiredSkillCount × 100`, which the PRD rules out.
- **The web doesn't use this endpoint yet.** The Compare page is planned to move onto it (FR-11.1), and it would then have to hide `percentage`.

**Request:**
1. **Match only skills the user says they have:** `UserSkill.status === HAVE`, or `onProfile === true` (skills added on the profile). Leave out `DONT_HAVE`, and `NOT_SURE` rows that aren't on the profile.
2. **Remove `percentage`** from `SkillMatchDto`.
   - Keep `matchedRequiredSkills`, `requiredSkillCount` and `niceToHaveSkills`, so clients can say "3 of 5 key skills you said you have".
   - **This is a breaking change.** Please check with the mobile developer that the app doesn't read `percentage`. If it does, return `null` for one release first and remove it after.
3. **OpenAPI:** update the baseline.

```jsonc
"skillMatch": {
  "matchedRequiredSkills": [{ "id": "…", "name": "SQL" }],
  "requiredSkillCount": 5,
  "niceToHaveSkills": [{ "id": "…", "name": "Python", "matched": false }]
}
```

**Frontend follow-up:** when Compare moves onto `GET /careers/compare`, show the counts as "N of M key skills you said you have". Show no percentage either way.

**Done when:**
- A user who marked every required skill "Not yet" gets an empty `matchedRequiredSkills`.
- A user who marked them all "Have", or added them to their profile, gets all of them.
- There is no `percentage` field.

---

## R-07: Count "Not sure" answers as gaps in the assessment save response

**PRD:** FR-10, first criterion: "A user can select skills they believe they have and see **which reviewed career skills they have not selected**." A skill answered "Not sure" wasn't selected as had, so it's a gap.

**Today:**
- `PUT /me/skills/assessment` returns `stats` (`have`, `dontHave`, `notSure`) and `gaps`.
- `gaps` only lists skills with status `DONT_HAVE` (`src/skills/skills-assessment.service.ts`, the loop that builds `gaps`). Answered "Not sure" skills are counted in `stats.notSure` but left out of `gaps`.
- The web works out its own gap list from the answers, counting both "Not yet" and "Not sure", and ignores this field. So the web is right, but any client that trusts `gaps`, such as the mobile app, shows fewer gaps than the web for the same answers.

**Request:**
- **What to include:** put answered "Not sure" skills in `gaps` too. Those are status `NOT_SURE` with `assessedAt` set, the same rule `stats.notSure` already uses. Leave out skills never answered.
- **Tell them apart:** add the answer to each gap, so clients can show "Not yet" and "Not sure" differently, as the web does.
- **Order:** keep sorting by `stepOrder`.
- **`allGapsClosed`:** check that it still means what the headstart logic needs. It may only need to consider `DONT_HAVE`, since "Not sure" doesn't move the starting step.
- **OpenAPI:** update the baseline.

```jsonc
"gaps": [
  { "skillId": "…", "skillName": "SQL", "status": "DONT_HAVE", "stepId": "…", "stepTitle": "Databases", "stepOrder": 3 },
  { "skillId": "…", "skillName": "Git", "status": "NOT_SURE", "stepId": "…", "stepTitle": "Version control", "stepOrder": 5 }
]
```

**Frontend follow-up:** none needed. The web already shows "Not sure" gaps. If the web later reads `gaps` from this response, it can use `status` for the tag.

**Done when:** saving answers with one "Not yet" and one "Not sure" skill returns both in `gaps`, each with its `status`, in roadmap order.

---

## R-08: Let listings be reported, verified and withdrawn

**PRD:** FR-12:
- "Listings require provider, source link, eligibility, relevant geography, **career tags**, and deadline or explicit unknown deadline."
- "**A named reviewer verifies the listing**; expired listings are removed from active browsing and **can be reported**."

**Today:**
- **Expired listings:** ✅ already right. `GET /opportunities` lists only `VERIFIED` listings that haven't expired.
- **Reporting:** the web now has "Report a problem" on every listing. `FeedbackTargetType` has no `OPPORTUNITY` and `FeedbackSection` has no section for it, so the report goes in as `GENERAL` feedback, with the listing's title, organisation and link in the description. Reviewers can't filter or count reports by listing.
- **Verification:**
  - `Opportunity` has `verification` (`DRAFT` / `VERIFIED` / `WITHDRAWN`), `verifiedById`, `verifiedAt` and `lastCheckedAt`.
  - **No endpoint sets them.** `opportunities.controller.ts` only has list, detail and save/unsave. Only `prisma/seed-opportunities.ts` sets them.
  - So nobody can add, verify, re-check or withdraw a listing without a database change.
- **Career tags on the list:** the list items (`opportunity-list.ts`) have no `careers`; only the detail response does. The web shows tags on the listing page, which meets the PRD, but can't on directory cards.
- **Saved state on the listing page:** `OpportunityDetailDto` has no `isSaved` (the list items do). So on a listing's own page, "Save for later" always starts as not saved, even when the user saved it.

**Request:**
1. **Report target:**
   - Add `OPPORTUNITY` to `FeedbackTargetType` and to the target visibility check (any listing that exists; closed ones can still be reported).
   - Add `OPPORTUNITIES` to `FeedbackSection`, or accept the opportunity target with `GENERAL`, whichever suits the admin Reports view.
2. **Listing maintenance, for staff:** admin endpoints guarded like the rest (Editor to edit, Reviewer or Publisher to verify):
   - list listings in any `verification` state;
   - create and edit a listing (title, organisation, location, `audience`, `careers`, `applyUrl`, `deadline` / `deadlineUnknown`, and so on);
   - **verify:** sets `VERIFIED`, `verifiedById` to the caller and `verifiedAt` to now;
   - **mark checked:** updates `lastCheckedAt`;
   - **withdraw:** sets `WITHDRAWN`.

   Could reuse the revisions system if an `OPPORTUNITY` strategy fits; the backend team's call.
3. **Optional:** add `careers` (`id`, `title`) to list items, so directory cards can show career tags.
4. **Related:** add `isSaved` to `OpportunityDetailDto` for the signed-in caller, as list items already have.
5. **OpenAPI:** update the baseline.

**Frontend follow-up:**
- File listing reports with `targetType: "OPPORTUNITY"` and the listing's ID instead of as general feedback.
- Start "Save for later" from `isSaved` on the detail page.
- Add an Opportunities area to the web admin once the endpoints exist. That's new work, separate from the FR-07 content admin.
- Show career tags on cards if the list sends them.

**Process:** name who verifies listings and how often they're re-checked. The PRD asks for a named reviewer.

**Done when:**
- A report from a listing is stored against that listing.
- A Reviewer can verify, re-check and withdraw a listing through the API. Verifying records who did it and when, and withdrawing removes it from `GET /opportunities`.
- The detail response says whether the caller saved the listing.
