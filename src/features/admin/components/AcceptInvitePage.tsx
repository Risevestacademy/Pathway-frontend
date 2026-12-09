import { useState } from "react";
import { Link } from "@tanstack/react-router";
import clsx from "clsx";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { useAuthStore } from "../../../lib/stores/authStore";
import { useAcceptInvite } from "../hooks/useAcceptInvite";

const shell = "flex flex-1 flex-col items-center justify-center px-4 py-10";

/** Shown while the session is checked, which can take a moment if the backend is waking up. */
export function AcceptInvitePending() {
  return (
    <main id="main-content" className={shell}>
      <section className="w-full max-w-sm">
        <StateMessage kind="loading" title="Loading your invite" />
      </section>
    </main>
  );
}

/** An invite that can't be used any more, and the way on from it. */
function Spent({
  tone,
  title,
  body,
  action,
  children,
}: {
  tone: "warning" | "brand";
  title: string;
  body: string;
  action: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col items-center text-center">
      <span
        aria-hidden
        className={clsx(
          "grid size-20 place-items-center rounded-3xl font-display text-4xl",
          tone === "warning" ? "bg-warning-50 text-warning-700" : "bg-brand-50 text-brand-500",
        )}
      >
        !
      </span>
      <h1 className="mt-6 font-display text-2xl font-medium text-ink">{title}</h1>
      <p className="mt-2 text-sm text-grey-600">{body}</p>
      <LinkButton to="/admin-login" size="lg" className="mt-8 w-full">
        {action}
      </LinkButton>
      {children}
    </div>
  );
}

/** Accept a team invite from the emailed link (/accept-invite?token=…). */
export function AcceptInvitePage({
  token,
  onUseDifferentAccount,
}: {
  token: string | undefined;
  /** Signs out and sends them to log in again, then back to this link. */
  onUseDifferentAccount: () => Promise<void>;
}) {
  const email = useAuthStore((s) => s.user?.email);
  const accept = useAcceptInvite();
  const [switching, setSwitching] = useState(false);
  const [switchFailed, setSwitchFailed] = useState(false);
  const errorCode = (accept.error as { code?: string } | null)?.code;

  const switchAccount = async () => {
    setSwitching(true);
    setSwitchFailed(false);
    try {
      await onUseDifferentAccount();
    } catch {
      setSwitchFailed(true);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <main id="main-content" className={shell}>
      <section className="w-full max-w-sm">
        {!token ? (
          <StateMessage
            kind="error"
            title="This invite link is incomplete"
            body="Open the link from your invite email again, or ask for a new invite."
            action={
              <LinkButton isPrimary={false} to="/">
                Go to Pathway
              </LinkButton>
            }
          />
        ) : accept.isSuccess ? (
          <StateMessage
            kind="empty"
            title="You’ve joined the team"
            body="Your invite is accepted. You can now open the admin area."
            action={<LinkButton to="/admin">Go to admin</LinkButton>}
          />
        ) : errorCode === "INVITE_EXPIRED" ? (
          <Spent
            tone="warning"
            title="This invite has expired"
            body="Invites only last for a limited time. Ask the admin who invited you to send a new one."
            action="Back to log in"
          />
        ) : errorCode === "INVITE_ALREADY_ACCEPTED" ? (
          <Spent
            tone="brand"
            title="This invite was already used"
            body="It has already been accepted. Log in to the content admin to carry on."
            action="Log in"
          >
            <Link
              to="/reset-password"
              className="focus-ring mt-6 rounded text-sm font-medium text-brand-600 hover:underline"
            >
              Forgot password?
            </Link>
          </Spent>
        ) : (
          <div className="flex flex-col gap-5 text-center">
            <div>
              <h1 className="font-display text-2xl font-medium text-ink">Accept your invite</h1>
              <p className="mt-2 text-sm text-ink-muted">
                You’ve been invited to join Pathway content admin. Accepting adds you to the team
                with the role you were invited as.
              </p>
              {email && (
                <p className="mt-3 text-sm text-ink-muted">
                  Signed in as <strong className="font-medium text-ink">{email}</strong>. The
                  invite only works for the email it was sent to.
                </p>
              )}
            </div>

            {accept.isError && (
              <p role="alert" className="text-sm text-danger-700">
                {accept.error.message}
              </p>
            )}

            {switchFailed && (
              <p role="alert" className="text-sm text-danger-700">
                We couldn’t sign you out. Check your connection and try again.
              </p>
            )}

            <div className="flex flex-col gap-3">
              <Button size="lg" disabled={accept.isPending || switching} onClick={() => accept.mutate(token)}>
                {accept.isPending ? "Accepting..." : "Accept invite"}
              </Button>
              <Button
                isPrimary={false}
                disabled={accept.isPending || switching}
                onClick={() => void switchAccount()}
              >
                {switching ? "Signing out..." : "Use a different account"}
              </Button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
