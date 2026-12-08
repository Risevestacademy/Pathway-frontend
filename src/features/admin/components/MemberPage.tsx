import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "../../../components/ui/Button";
import { Dialog } from "../../../components/ui/Dialog";
import { Skeleton } from "../../../components/ui/Skeleton";
import { StateMessage } from "../../../components/ui/StateMessage";
import { useAdminStore } from "../adminStore";
import { useAdminCareers } from "../hooks/useAdminCareers";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useTeamMembers } from "../hooks/useTeamMembers";
import {
  dayLabel,
  isLastAdmin,
  type CareerAccess,
  type Role,
  type TeamMember,
} from "../admin.workflow";
import { formatDate } from "../admin.utils";
import { BackLinkTo } from "../../skillCheck/components/BackLink";
import { Banner } from "./Banner";
import { CareerAccessPicker, RoleCards } from "./TeamFormParts";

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
  const { members, isLoadingInvites } = useTeamMembers(isAdmin);
  const member = members.find((m) => m.id === memberId);

  if (!member && isLoadingInvites) {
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

  return <MemberEditor key={member.id} member={member} />;
}

function MemberEditor({ member }: { member: TeamMember }) {
  const navigate = useNavigate();
  const members = useAdminStore((s) => s.members);
  const updateMember = useAdminStore((s) => s.updateMember);
  const removeMember = useAdminStore((s) => s.removeMember);
  const { rows } = useAdminCareers({ detailFor: [] });

  const [roles, setRoles] = useState<Role[]>(member.roles);
  const [access, setAccess] = useState<CareerAccess>(member.careerAccess);
  const [attempted, setAttempted] = useState(false);
  const [removing, setRemoving] = useState(false);

  const firstName = member.name.split(" ")[0];
  const lastAdmin = isLastAdmin(members, member.id);
  const losesAdmin = lastAdmin && !roles.includes("admin");
  const error =
    roles.length === 0
      ? "Pick at least one role."
      : losesAdmin
        ? "Keep at least one Admin on the team."
        : null;

  const goBack = () => void navigate({ to: "/admin/team" });

  const save = () => {
    setAttempted(true);
    if (error) return;
    updateMember(member.id, { roles, careerAccess: access });
    goBack();
  };

  const confirmRemove = () => {
    removeMember(member.id);
    goBack();
  };

  const status =
    member.invitedAt && !member.lastActive
      ? `Invited ${formatDate(member.invitedAt)}`
      : `Last active ${member.lastActive ? dayLabel(member.lastActive).toLowerCase() : "never"}`;

  return (
    <main id="main-content" className="flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8">
      <BackButton />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {member.name}
          </h1>
          <p className="mt-2 text-ink-muted">
            {member.email} · {status}
          </p>
        </div>
        <div className="flex gap-3">
          <Button isPrimary={false} onClick={goBack}>
            Cancel
          </Button>
          <Button disabled={member.serverManaged} onClick={save}>
            Save changes
          </Button>
        </div>
      </div>

      <Banner tone="info" title="Not connected yet">
        {member.serverManaged
          ? "This person’s roles come from the server, so they can’t be changed here yet, and they can’t be removed."
          : "Changes to this person are saved in this browser only."}
      </Banner>

      {attempted && error && (
        <Banner tone="danger" title="We couldn’t save these changes">
          {error}
        </Banner>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Roles" subtitle="A person can hold more than one role.">
          <RoleCards value={roles} onChange={setRoles} />
        </Card>

        <div className="flex flex-col gap-4">
          <Card title="Career access" subtitle="Limit which careers this person can edit.">
            <CareerAccessPicker
              value={access}
              careers={rows.map((r) => r.title)}
              onChange={setAccess}
            />
          </Card>

          <Card
            title="Remove from team"
            subtitle="They lose access straight away. Their past edits stay in each career’s history."
          >
            <Button
              className="self-start !border-danger-700 !bg-danger-600"
              disabled={member.serverManaged}
              onClick={() => setRemoving(true)}
            >
              Remove {member.name}
            </Button>
          </Card>
        </div>
      </div>

      {roles.includes("editor") && roles.includes("reviewer") && (
        <Banner tone="info" title="Reviewers can’t approve their own changes">
          {firstName} holds both Editor and Reviewer, so another reviewer must approve what{" "}
          {firstName} submits.
        </Banner>
      )}

      <Dialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${member.name}?`}
        description="They lose access straight away. Their past edits stay in each career’s history."
      >
        {lastAdmin && (
          <p role="alert" className="mt-4 text-sm text-danger-700">
            {firstName} is the only Admin. Make someone else an Admin first.
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <Button
            className="!border-danger-700 !bg-danger-600"
            disabled={lastAdmin}
            onClick={confirmRemove}
          >
            Remove {firstName}
          </Button>
          <Button isPrimary={false} onClick={() => setRemoving(false)}>
            Cancel
          </Button>
        </div>
      </Dialog>
    </main>
  );
}
