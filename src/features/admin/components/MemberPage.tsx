import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { useAuthStore } from "../../../lib/stores/authStore";
import { ROLE_TO_STAFF } from "../adminTeam.types";
import {
  useChangeTeamMemberRole,
  useRemoveTeamMember,
} from "../hooks/useTeamMemberActions";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useTeamMembers } from "../hooks/useTeamMembers";
import { ROLE_LABEL, isLastAdmin, type Role, type TeamMember } from "../admin.workflow";
import { BackLinkTo } from "../../skillCheck/components/BackLink";
import { Banner } from "./Banner";
import { RoleRadioCards } from "./TeamFormParts";

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

function BackButton() {
  return (
    // Its own margin is dropped: the page's gap spaces it.
    <div className="-mb-4">
      <BackLinkTo to="/admin/team" label="Back" />
    </div>
  );
}

export function MemberPage({ memberId }: { memberId: string }) {
  const { isAdmin } = useCurrentMember();
  // The same list as the Team page, so everyone listed there can be opened.
  const { members, isLoading } = useTeamMembers(isAdmin);
  const member = members.find((m) => m.id === memberId);

  if (!member && isLoading) {
    return (
      <main id="main-content" aria-busy className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
        <BackButton />
        <Skeleton className="h-16 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </main>
    );
  }

  if (!member) {
    return (
      <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
        <BackButton />
        <StateMessage
          kind="no-match"
          title="Person not found"
          body="They may have been removed. Go back to the team list."
        />
      </main>
    );
  }

  return <MemberEditor key={member.id} member={member} team={members} />;
}

function MemberEditor({ member, team }: { member: TeamMember; team: TeamMember[] }) {
  const navigate = useNavigate();
  const changeRole = useChangeTeamMemberRole();
  const remove = useRemoveTeamMember();
  const ownId = useAuthStore((s) => s.user?.id);

  const current = member.roles[0] ?? null;
  const [role, setRole] = useState<Role | null>(current);
  const [removing, setRemoving] = useState(false);

  const isSelf = member.id === ownId;
  const firstName = member.name.split(" ")[0];
  const lastAdmin = isLastAdmin(team, member.id);
  const changed = role !== null && role !== current;

  const goBack = () => void navigate({ to: "/admin/team" });

  const save = async () => {
    if (!role || !changed) return;
    try {
      await changeRole.mutateAsync({ userId: member.id, role: ROLE_TO_STAFF[role] });
    } catch {
      return; // Shown below.
    }
    goBack();
  };

  const confirmRemove = async () => {
    try {
      await remove.mutateAsync(member.id);
    } catch {
      return; // Shown in the dialog.
    }
    setRemoving(false);
    goBack();
  };

  const closeRemove = () => {
    remove.reset();
    setRemoving(false);
  };

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
      <BackButton />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {member.name}
          </h1>
          <p className="mt-2 text-ink-muted">
            {member.email}
            {current ? ` · ${ROLE_LABEL[current]}` : ""}
          </p>
        </div>
        <div className="flex gap-3">
          <Button isPrimary={false} onClick={goBack}>
            Cancel
          </Button>
          <Button
            disabled={isSelf || !changed || changeRole.isPending}
            onClick={() => void save()}
          >
            {changeRole.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>

      {isSelf && (
        <Banner tone="info" title="This is your account">
          You can’t change your own role or remove yourself. Ask another admin to do it.
        </Banner>
      )}

      {changeRole.isError && (
        <Banner tone="danger" title="We couldn’t save these changes">
          {changeRole.error.message}
        </Banner>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card
          title="Role"
          subtitle="Each person has one role. It applies the next time they use the app."
        >
          <RoleRadioCards
            value={role}
            onChange={(next) => {
              changeRole.reset();
              setRole(next);
            }}
            disabled={isSelf}
          />
        </Card>

        <Card
          title="Remove from team"
          subtitle="They lose staff access straight away and keep their account as a learner. Their past edits stay in each career’s history."
        >
          <Button
            className="self-start !border-danger-700 !bg-danger-600"
            disabled={isSelf}
            onClick={() => setRemoving(true)}
          >
            Remove {member.name}
          </Button>
        </Card>
      </div>

      <Dialog
        open={removing}
        onOpenChange={(open) => !open && closeRemove()}
        title={`Remove ${member.name}?`}
        description="They lose staff access straight away and keep their account as a learner. Their past edits stay in each career’s history."
      >
        {lastAdmin && (
          <p className="mt-4 text-sm text-danger-700">
            {firstName} is the only admin. Make someone else an admin first.
          </p>
        )}
        {remove.isError && (
          <p role="alert" className="mt-4 text-sm text-danger-700">
            {remove.error.message}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <Button
            className="!border-danger-700 !bg-danger-600"
            disabled={lastAdmin || remove.isPending}
            onClick={() => void confirmRemove()}
          >
            {remove.isPending ? "Removing..." : `Remove ${firstName}`}
          </Button>
          <Button isPrimary={false} onClick={closeRemove}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
