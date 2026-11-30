# Where the PRD is out of date

This log records places where the product **deliberately** differs from the Pathway PRD v0.3 (23 Sep 2026). Each entry says what the PRD says, what the product does instead, and what wording the PRD needs.

Gaps the team still intends to close belong in [PRD-AUDIT.md](PRD-AUDIT.md), not here.

Use this log to update the PRD (PRD §13, step 6). The PRD asks for the date, the decision, the reason, who decided, and the affected requirements to be recorded.

**Adding an entry:** give it the next `U-` number. Fill in every field. If the reason isn't recorded, say so rather than inventing one. Once the PRD itself is updated, mark the entry "✅ PRD updated", with the PRD version.

---

## U-01: Browsing doesn't require choosing a level first

| | |
|---|---|
| **Requirement** | FR-01, first acceptance criterion; §5 "Onboard and Explore" journey |
| **Date** | 30 Nov 2026 |
| **Decided by** | Abiola Awoyemi. Needs Product Lead sign-off. |
| **PRD status** | ⏳ PRD not yet updated |

**The PRD says:** "Users choose a level (university student, recent graduate, or early-career professional) before browsing." The §5 journey begins: Open Pathway → Choose level → … → Choose career.

**The product does this instead:**
- **Browsing without a level is intended.** These entry points open the careers catalogue (`/careers`) directly, with no level chosen:
  - "Explore" in the app's top nav;
  - "Open app" on the landing page;
  - sign-in, sign-up and email verification, which all finish on `/careers`.
- **"Get started"** on the landing page, in both the nav and the hero, goes to **sign-up** (`/signup`), not to onboarding. A signed-in user who opens `/signup` is redirected to `/careers`.
- **Choosing a level stays optional.** It's offered:
  - in the onboarding flow (`/careers/onboarding`), reached from "Build my pathway" on Explore;
  - in the catalogue's Level filter;
  - in the profile.

  The level can be changed at any time, as the PRD requires.

**Suggested PRD wording for FR-01:** "Users can choose a level (university student, recent graduate, or early-career professional) to filter the catalogue. Browsing doesn't require a level, and the level can be changed at any time."

**Suggested change to §5:** make "Choose level" an optional step in "Onboard and Explore".

**Reason:** not recorded. To be added by whoever made the decision.
