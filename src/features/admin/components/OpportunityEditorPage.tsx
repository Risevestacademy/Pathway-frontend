import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import { Button, LinkButton } from "../../../components/ui/Button";
import { StateMessage } from "../../../components/ui/StateMessage";
import { usePageTitle } from "../../../lib/a11y/usePageTitle";
import { fetchAllAdminCareers } from "../../../lib/api/adminCareers.api";
import {
  AdminOpportunityError,
  toAdminOpportunityError,
} from "../../../lib/api/adminOpportunities.api";
import { queryKeys } from "../../../lib/queryKeys";
import { formatDate } from "../admin.utils";
import {
  FORM_FIELD_ORDER,
  LIMITS,
  knownFields,
  toCreateInput,
  toOpportunityForm,
  toUpdateInput,
  untouchedUnknown,
  validateOpportunity,
  type OpportunityForm,
  type OpportunityFormField,
} from "../adminOpportunities.form";
import {
  OPPORTUNITY_TYPES,
  VERIFICATION_TONE,
  typeLabel,
  verificationLabel,
  type OpportunityRecord,
} from "../adminOpportunities.types";
import {
  useCreateOpportunity,
  useOpportunityRecord,
  useUpdateOpportunity,
} from "../hooks/useAdminOpportunities";
import { Banner } from "./Banner";
import { OpportunityErrorAlert } from "./OpportunityErrorAlert";
import {
  CareerPicker,
  CheckboxField,
  InputField,
  NativeSelectField,
  TextAreaInput,
} from "./OpportunityFields";

const MAIN = "flex flex-1 flex-col gap-6 px-page-mobile py-6 sm:px-page-tablet lg:p-8";

function BackButton() {
  return (
    <LinkButton isPrimary={false} to="/admin/opportunities" className="self-start">
      <ChevronLeft className="size-4" aria-hidden />
      Back to listings
    </LinkButton>
  );
}

/** /admin/opportunities/new */
export function NewOpportunityPage() {
  usePageTitle("Add a listing");
  return <OpportunityEditor />;
}

/** /admin/opportunities/$opportunityId */
export function OpportunityEditorPage({
  opportunityId,
  created = false,
}: {
  opportunityId: string;
  /** Just created: says so above the form. */
  created?: boolean;
}) {
  const record = useOpportunityRecord(opportunityId);
  usePageTitle(record.data ? `Edit ${record.data.listing.title}` : "Edit listing");

  if (record.isPending) {
    return (
      <main id="main-content" aria-busy className={MAIN}>
        <BackButton />
        <StateMessage kind="loading" title="Loading listing" />
      </main>
    );
  }

  if (record.isError || !record.data) {
    return (
      <main id="main-content" className={MAIN}>
        <BackButton />
        {record.isError ? (
          <StateMessage
            kind="error"
            title="Couldn’t load this listing"
            body={toAdminOpportunityError(record.error, "load").message}
            action={<Button onClick={() => void record.refetch()}>Try again</Button>}
          />
        ) : (
          <StateMessage
            kind="no-match"
            title="Listing not found"
            body="It may have been removed. Go back to the listings and try again."
          />
        )}
      </main>
    );
  }

  return <OpportunityEditor key={opportunityId} record={record.data} created={created} />;
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line-strong p-6">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

type Saved = "created" | "saved" | "none" | null;

/** One form for adding a listing (no record) and editing one. */
function OpportunityEditor({ record, created = false }: { record?: OpportunityRecord; created?: boolean }) {
  const navigate = useNavigate();
  const isNew = !record;
  const [current, setCurrent] = useState(record);
  const [initial, setInitial] = useState(() => toOpportunityForm(record));
  const [form, setForm] = useState(initial);
  const [known, setKnown] = useState(() => knownFields(record));
  const [touched, setTouched] = useState<ReadonlySet<OpportunityFormField>>(new Set());
  const [attempted, setAttempted] = useState(false);
  const [saved, setSaved] = useState<Saved>(created ? "created" : null);
  const [saveError, setSaveError] = useState<AdminOpportunityError | null>(null);
  const create = useCreateOpportunity();
  const update = useUpdateOpportunity(record?.listing.id ?? "");
  const pending = create.isPending || update.isPending;

  const careers = useQuery({
    queryKey: queryKeys.admin.careers.list,
    queryFn: fetchAllAdminCareers,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const errors = validateOpportunity(form, untouchedUnknown(known, touched));
  const shown = attempted ? errors : {};
  /** A hint for a field that couldn't be loaded and hasn't been touched. */
  const notLoaded = (field: OpportunityFormField, text = "Not loaded. Leave it blank to keep what’s saved.") =>
    !known.has(field) && !touched.has(field) ? text : undefined;

  const change = (patch: Partial<OpportunityForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setTouched((t) => new Set([...t, ...(Object.keys(patch) as OpportunityFormField[])]));
    setSaved(null);
    setSaveError(null);
  };

  // Published careers to pick from, plus any already linked that aren't (e.g. retired).
  const linked = current && current.source !== "list" ? current.listing.careers : [];
  const published = (careers.data ?? [])
    .filter((c) => c.status === "PUBLISHED")
    .map(({ id, title }) => ({ id, title }));
  const careerOptions = [
    ...published,
    ...linked.filter((c) => !published.some((p) => p.id === c.id)),
  ].sort((a, b) => a.title.localeCompare(b.title));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    setAttempted(true);
    setSaved(null);
    setSaveError(null);

    const firstError = FORM_FIELD_ORDER.find((f) => errors[f]);
    if (firstError) {
      document.getElementById(`opportunity-${firstError}`)?.focus();
      return;
    }

    try {
      if (isNew) {
        const listing = await create.mutateAsync(toCreateInput(form));
        void navigate({
          to: "/admin/opportunities/$opportunityId",
          params: { opportunityId: listing.id },
          search: { created: true },
        });
        return;
      }
      const body = toUpdateInput(form, initial, known, touched);
      if (Object.keys(body).length === 0) {
        setSaved("none");
        return;
      }
      const listing = await update.mutateAsync(body);
      const next: OpportunityRecord = { source: "admin", listing };
      const values = toOpportunityForm(next);
      setCurrent(next);
      setInitial(values);
      setForm(values);
      setKnown(knownFields(next));
      setTouched(new Set());
      setAttempted(false);
      setSaved("saved");
    } catch (error) {
      setSaveError(toAdminOpportunityError(error, isNew ? "create" : "save"));
    }
  };

  const listing = current?.listing;

  return (
    <main id="main-content" className={MAIN}>
      <BackButton />

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {listing ? listing.title : "Add a listing"}
          </h1>
          {listing && (
            <Badge tone={VERIFICATION_TONE[listing.verification] ?? "neutral"}>
              {verificationLabel(listing.verification)}
            </Badge>
          )}
        </div>
        <p className="mt-2 text-ink-muted">
          {listing
            ? `${listing.organisation} · Added ${formatDate(listing.createdAt)}`
            : "It’s saved as a draft. A reviewer verifies it before learners can see it."}
        </p>
      </div>

      {saved === "created" && (
        <Banner tone="success" title="Listing created as a draft">
          A reviewer can verify it from the listings page once it has who can apply, a linked
          career and a deadline (or is marked rolling).
        </Banner>
      )}
      {saved === "saved" && (
        <Banner tone="success" title="Changes saved">
          {listing?.verification === "VERIFIED"
            ? "Learners see the changes straight away."
            : "Learners will see them once the listing is verified."}
        </Banner>
      )}
      {saved === "none" && (
        <Banner tone="info" title="Nothing to save">
          You haven’t changed anything yet.
        </Banner>
      )}
      {current?.source === "public" && (
        <Banner tone="info" title="Loaded from the public listing">
          Whether the organisation is private can’t be loaded yet, so that box only changes what’s
          saved if you change it.
        </Banner>
      )}
      {current?.source === "list" && (
        <Banner tone="warning" title="Some details can’t be loaded yet">
          For drafts and withdrawn listings, only the title, type, organisation, location and
          deadline can be loaded. The other fields start blank: anything you fill in replaces
          what’s saved, and anything you leave blank stays as it is.
        </Banner>
      )}
      {saveError && (
        <OpportunityErrorAlert
          title={isNew ? "We couldn’t create this listing" : "We couldn’t save your changes"}
          message={saveError.message}
          problems={saveError.problems}
        />
      )}

      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-6">
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card title="Basics">
            <InputField
              name="title"
              label="Title"
              value={form.title}
              error={shown.title}
              onChange={(title) => change({ title })}
            />
            <NativeSelectField
              name="type"
              label="Type"
              value={form.type}
              placeholder="Pick a type"
              options={OPPORTUNITY_TYPES.map((t) => ({ value: t, label: typeLabel(t) }))}
              error={shown.type}
              onChange={(type) => change({ type })}
            />
            <InputField
              name="organisation"
              label="Organisation"
              value={form.organisation}
              error={shown.organisation}
              onChange={(organisation) => change({ organisation })}
            />
            <CheckboxField
              name="isPrivateOrg"
              label="Private organisation"
              checked={form.isPrivateOrg}
              hint={
                notLoaded(
                  "isPrivateOrg",
                  "The current setting couldn’t be loaded. It’s only saved if you change this box.",
                ) ?? "Tick if the organisation is privately owned."
              }
              onChange={(isPrivateOrg) => change({ isPrivateOrg })}
            />
            <InputField
              name="location"
              label="Location"
              value={form.location}
              error={shown.location}
              hint="e.g. Lagos, Nigeria, or Remote."
              onChange={(location) => change({ location })}
            />
            <InputField
              name="applyUrl"
              label="Apply link"
              type="url"
              value={form.applyUrl}
              error={shown.applyUrl}
              hint={notLoaded("applyUrl") ?? "Where learners apply, starting with https://."}
              maxLength={LIMITS.url}
              onChange={(applyUrl) => change({ applyUrl })}
            />
          </Card>

          <Card title="About the opportunity">
            <TextAreaInput
              name="description"
              label="Description"
              rows={6}
              value={form.description}
              error={shown.description}
              hint={notLoaded("description")}
              onChange={(description) => change({ description })}
            />
            <TextAreaInput
              name="audience"
              label="Who can apply"
              optional
              value={form.audience}
              error={shown.audience}
              hint={
                notLoaded("audience") ??
                "One per line. At least one is needed before it can be verified."
              }
              onChange={(audience) => change({ audience })}
            />
            <TextAreaInput
              name="responsibilities"
              label="Responsibilities"
              optional
              value={form.responsibilities}
              error={shown.responsibilities}
              hint={notLoaded("responsibilities") ?? "One per line."}
              onChange={(responsibilities) => change({ responsibilities })}
            />
          </Card>

          <Card title="Dates and pay">
            <InputField
              name="deadline"
              label="Deadline"
              type="date"
              optional
              value={form.deadline}
              disabled={form.rolling}
              error={shown.deadline}
              hint="A deadline, or no deadline, is needed before it can be verified."
              onChange={(deadline) => change({ deadline })}
            />
            <CheckboxField
              name="rolling"
              label="No deadline (rolling)"
              checked={form.rolling}
              onChange={(rolling) => change({ rolling, deadline: rolling ? "" : form.deadline })}
            />
            <InputField
              name="startDate"
              label="Start date"
              type="date"
              optional
              value={form.startDate}
              hint={notLoaded("startDate")}
              onChange={(startDate) => change({ startDate })}
            />
            <InputField
              name="duration"
              label="Duration"
              optional
              value={form.duration}
              error={shown.duration}
              hint={notLoaded("duration") ?? "e.g. 6 months."}
              onChange={(duration) => change({ duration })}
            />
            <InputField
              name="pay"
              label="Pay"
              optional
              value={form.pay}
              error={shown.pay}
              hint={notLoaded("pay") ?? "e.g. ₦150,000 a month, or Unpaid."}
              onChange={(pay) => change({ pay })}
            />
          </Card>

          <Card title="Careers">
            <CareerPicker
              careers={careerOptions}
              value={form.careerIds}
              error={shown.careerIds}
              loading={careers.isPending}
              loadError={careers.isError}
              hint={
                notLoaded(
                  "careerIds",
                  "The linked careers couldn’t be loaded. Ticking any here replaces the ones already linked.",
                ) ?? "At least one is needed before it can be verified."
              }
              onChange={(careerIds) => change({ careerIds })}
            />
          </Card>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" aria-disabled={pending || undefined}>
            {pending ? "Saving..." : isNew ? "Create draft" : "Save changes"}
          </Button>
          <LinkButton isPrimary={false} to="/admin/opportunities">
            Cancel
          </LinkButton>
        </div>
      </form>
    </main>
  );
}
