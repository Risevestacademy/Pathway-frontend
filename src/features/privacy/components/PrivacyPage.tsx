import clsx from "clsx";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import PublicPageLayout from "@/features/landing/components/PublicPageLayout";
import { container, eyebrow } from "@/features/landing/landing.styles";
import { usePageTitle } from "@/lib/a11y/usePageTitle";
import {
  DATA_EXPORT_LINK_MAX_DAYS,
  DELETE_CONFIRMATION,
} from "@/lib/api/account.api";

/** Shown at the top. Change it whenever the page changes. */
const PRIVACY_LAST_UPDATED = "7 December 2026";

const SECTIONS = [
  { id: "what-we-keep", title: "What we keep and why" },
  { id: "in-your-browser", title: "What’s stored in your browser" },
  { id: "analytics", title: "Usage analytics, only if you agree" },
  { id: "error-reports", title: "Error reports" },
  { id: "emails", title: "Emails we send" },
  { id: "copy-of-your-data", title: "Get a copy of your data" },
  { id: "delete-your-account", title: "Delete your account" },
  { id: "contact", title: "Questions" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const linkClass = "focus-ring rounded font-medium text-brand-600 underline hover:text-brand-700";

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const title = SECTIONS.find((section) => section.id === id)?.title;
  return (
    <section aria-labelledby={`${id}-heading`} className="border-t border-grey-100 pt-10">
      <h2
        id={`${id}-heading`}
        className="scroll-mt-28 font-landing-display text-2xl leading-8 font-bold tracking-[-0.01em] text-ink sm:text-[1.75rem]"
      >
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Item({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-grey-50 px-5 py-4">
      <h3 className="font-landing-body text-lg leading-6 font-semibold text-ink">{title}</h3>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </div>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-grey-400">{children}</ul>;
}

function SettingsPath({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>;
}

/**
 * Written from what the app and its API do today. When either changes what it
 * keeps or sends, change this page and PRIVACY_LAST_UPDATED with it.
 */
export default function PrivacyPage() {
  usePageTitle("Privacy policy");

  return (
    <PublicPageLayout>
      <div className={clsx(container, "pt-12 pb-24 md:pt-20")}>
        <article className="mx-auto flex max-w-[760px] flex-col gap-10 font-landing-body text-base leading-7 text-grey-600">
          <header className="flex flex-col gap-4">
            <p className={eyebrow}>Privacy policy</p>
            <h1 className="font-landing-display text-[2.5rem] leading-[1.1] font-bold tracking-[-0.02em] text-ink sm:text-[3rem]">
              How Pathway uses your data
            </h1>
            <p className="w-fit rounded-xl bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700">
              Last updated: {PRIVACY_LAST_UPDATED}
            </p>
            <p className="text-lg leading-7 text-ink-subtle">
              This page explains what Pathway keeps about you, why, and the controls you have.
              It describes how the app works today.
            </p>
          </header>

          <section aria-labelledby="short-version-heading" className="rounded-3xl border border-line p-6">
            <h2 id="short-version-heading" className="font-landing-display text-xl font-bold text-ink">
              The short version
            </h2>
            <div className="mt-3">
              <List>
                <li>We keep what you give us to run Pathway: your account, your answers and your progress.</li>
                <li>
                  Usage analytics in your browser only starts if you say yes, and it never includes your
                  name, your email or anything you type.
                </li>
                <li>
                  You can get a copy of your data, turn analytics off or delete your account at any time from{" "}
                  <SettingsPath>Settings, Privacy and data</SettingsPath>.
                </li>
              </List>
            </div>
          </section>

          <nav aria-labelledby="contents-heading">
            <h2 id="contents-heading" className="font-landing-display text-xl font-bold text-ink">
              On this page
            </h2>
            <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}-heading`} className={linkClass}>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <Section id="what-we-keep">
            <p>We keep these on our servers, linked to your account, to run Pathway for you.</p>
            <Item title="Your account">
              <p>
                Your email address, your name and your password. We store the password only in a scrambled
                form (a hash), which can’t be turned back into the password. If you sign in with Google, we keep
                the ID Google gives your account, so we can recognise you next time.
              </p>
              <p>We use these to sign you in and to send you the emails described below.</p>
            </Item>
            <Item title="Your profile and onboarding answers">
              <p>
                Your career stage, education level, institution and course, years of experience, internships,
                career interests and the skills you add. We use them to suggest careers and shape your
                pathway.
              </p>
              <p>
                If you answer the onboarding questions before you have an account, the answers stay in that
                browser tab only. They’re forgotten when you close it, sign in or sign up, so they never
                reach an account.
              </p>
            </Item>
            <Item title="Your Skill Check answers">
              <p>
                When you finish a Skill Check, we keep your answers to show where you stand and what to
                learn next.
              </p>
            </Item>
            <Item title="Your progress">
              <p>
                The pathways you start, the steps, tasks and checklist items you complete, the resources you
                finish, your quiz attempts, and the XP, streaks and badges that come from them.
              </p>
            </Item>
            <Item title="Saved careers and opportunities">
              <p>The careers and opportunities you save, so you can come back to them.</p>
            </Item>
            <Item title="Feedback reports">
              <p>
                When you report a problem, we keep what you write, which page or item it’s about, and the
                email address if you add one. If you’re signed in, the report is linked to your account. Our
                team reads reports to fix what’s wrong.
              </p>
            </Item>
            <Item title="Notifications">
              <p>
                Your notification settings (which updates you want, in the app and by email) and the
                notifications we show you in the app.
              </p>
            </Item>
          </Section>

          <Section id="in-your-browser">
            <List>
              <li>A sign-in cookie that keeps you signed in. The pages themselves can’t read it.</li>
              <li>Your usage analytics choice and your Sounds setting.</li>
              <li>
                Skill Check answers you haven’t finished yet, so you don’t lose them if you leave the page.
              </li>
              <li>
                A few short-lived details while you sign up or change your email, such as the address
                waiting for its code. These last until you close the tab.
              </li>
              <li>If usage analytics is on, PostHog keeps its own identifier here so it can tell visits apart.</li>
            </List>
          </Section>

          <Section id="analytics">
            <Item title="In your browser">
              <p>
                We use PostHog. Nothing is sent until you choose <SettingsPath>Keep it on</SettingsPath> in
                the notice that appears on your first visit, or turn on{" "}
                <SettingsPath>Usage analytics</SettingsPath> in Settings. When it’s on, it records:
              </p>
              <List>
                <li>the pages you open</li>
                <li>
                  when you view a career or its details, open a roadmap, open a learning resource, or click
                  Apply on an opportunity, with that item’s name and ID
                </li>
                <li>technical details PostHog records with every event, such as your browser and device type</li>
              </List>
              <p>
                When you’re signed in, these are linked to your account ID only, never your name or email.
                We’ve turned off PostHog’s automatic click tracking and screen recordings, so it doesn’t
                record what you type or the text of what you click. Links that carry one-time tokens, such as invite
                links, have the token removed before anything is sent.
              </p>
            </Item>
            <Item title="On our servers">
              <p>
                Our servers can also record a few account events: signing up, signing in, verifying your
                email, resetting your password, saving a pathway and completing a step. They carry your
                account ID only, with no name, email or anything you typed.
              </p>
              <p>
                These follow the Usage analytics setting on your account, which starts on for new accounts.
                When you turn it off, in Settings or by choosing <SettingsPath>Turn it off</SettingsPath> in
                the notice, our servers stop recording them.
              </p>
            </Item>
            <p>
              To change it, go to <SettingsPath>Settings, Privacy and data, Usage analytics</SettingsPath>.
              Turning it off stops new events. It doesn’t remove ones already sent.
            </p>
          </Section>

          <Section id="error-reports">
            <p>
              When something breaks in the app, it sends an error report to Sentry so we can fix it. A report
              has the error, the page address (with one-time tokens removed), your browser details and, if
              you’re signed in, your account ID.
            </p>
            <p>
              It’s set up to leave out your name, your email, your cookies, the content of forms you send
              us, and the tokens that keep you signed in.
            </p>
            <p>
              Our servers also report their own errors to Sentry, with Sentry’s option to attach personal
              details turned off.
            </p>
          </Section>

          <Section id="emails">
            <p>We email you:</p>
            <List>
              <li>codes to verify your email, reset your password or confirm a new email address</li>
              <li>the link to your data export, when you ask for one</li>
              <li>a confirmation when you delete your account</li>
              <li>a note if someone tries to move their account to your email address</li>
              <li>
                the updates you’ve chosen in <SettingsPath>Settings, Notifications</SettingsPath>
              </li>
            </List>
          </Section>

          <Section id="copy-of-your-data">
            <p>
              Go to <SettingsPath>Settings, Privacy and data, Download my data</SettingsPath> and choose{" "}
              <SettingsPath>Email me a copy</SettingsPath>. We prepare a file and email a download link to
              your account email. There’s a limit on how often you can ask: by default, once every 24 hours.
            </p>
            <p>
              The link works once and expires within {DATA_EXPORT_LINK_MAX_DAYS} days. After it expires, we
              delete the file.
            </p>
            <p>The file includes:</p>
            <List>
              <li>your account basics: email, when you joined and your analytics setting</li>
              <li>your profile and the sign-in methods linked to your account, such as Google</li>
              <li>your skills, pathways, step progress, activity history and badges</li>
              <li>your saved careers and opportunities</li>
              <li>the feedback reports you sent</li>
              <li>your notifications and notification settings</li>
            </List>
            <p>
              It doesn’t include your Skill Check answers, quiz attempts, task checklist ticks or completed
              resources yet.
            </p>
          </Section>

          <Section id="delete-your-account">
            <p>
              Go to <SettingsPath>Settings, Privacy and data, Delete account</SettingsPath>. Enter your
              password and type {DELETE_CONFIRMATION} to confirm. You can’t undo it, so get a copy of your
              data first if you want one.
            </p>
            <p>We then remove:</p>
            <List>
              <li>your profile, onboarding answers and skills</li>
              <li>your Skill Check answers, pathways, progress, quiz attempts, XP, streaks and badges</li>
              <li>your saved careers and opportunities</li>
              <li>your notifications, notification settings and data exports</li>
              <li>your sign-in details, including the link to Google</li>
            </List>
            <p>
              What stays: an empty account record with no email, name or password, so our records stay
              consistent. Feedback reports you sent stay too, so we can keep fixing what you reported, but
              they’re no longer linked to you and the email address on them is removed. The text you wrote
              stays.
            </p>
            <p>
              You’re signed out everywhere, and we email a confirmation to the address you used. Deleting
              your account doesn’t remove analytics events or error reports already sent.
            </p>
            <p>
              If you only ever signed in with Google, set a password first with{" "}
              <Link to="/reset-password" className={linkClass}>
                Forgot password
              </Link>
              , then delete your account. Staff accounts can’t be deleted from Settings.
            </p>
          </Section>

          <Section id="contact">
            <p>Questions about this page or your data? Write to:</p>
            <address className="mt-2 not-italic font-medium text-ink">
              Talent Factory Africa (RC 8837461)
              <br />
              Attention: Data Protection Officer
              <br />
              358 Herbert Macaulay Way,
              <br />
              Yaba, Lagos, Nigeria
            </address>
          </Section>
        </article>
      </div>
    </PublicPageLayout>
  );
}
