import type { Career } from "@/types/career.types";
import { ReportIssueLink } from "@/features/feedback/components/ReportIssueLink";

const card = "rounded-[20px] border border-grey-100 bg-surface p-6";
const heading = "font-display text-xl leading-7 font-medium text-ink";

export default function CareerOverview({ career }: { career: Career }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className={card}>
        <section aria-labelledby="role-title">
          <h2 id="role-title" className={heading}>
            What the role involves
          </h2>
          <p className="mt-2 text-base leading-6 text-grey-600">{career.roleSummary}</p>
        </section>

        {career.workActivities.length > 0 && (
          <section aria-labelledby="activities-title" className="mt-6 border-t border-grey-100 pt-6">
            <h2 id="activities-title" className={heading}>
              Example work activities
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {career.workActivities.map((activity) => (
                <li
                  key={activity}
                  className="rounded-2xl border border-grey-100 p-6 text-body-lg text-ink"
                >
                  {activity}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {career.entryConsiderations.length > 0 && (
        <section aria-labelledby="entry-title" className={card}>
          <h2 id="entry-title" className={heading}>
            How people get into it
          </h2>
          <dl className="mt-4 grid gap-3">
            {career.entryConsiderations.map((item) => (
              <div key={item.label} className="rounded-2xl border border-grey-100 p-4">
                <dt className="text-sm font-semibold text-ink">{item.label}</dt>
                <dd className="mt-1 text-sm text-grey-600">{item.detail}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {career.tags.length > 0 && (
        <section aria-labelledby="skills-title" className={card}>
          <h2 id="skills-title" className={heading}>
            Skills you’ll need
          </h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {career.tags.map((skill) => (
              <li
                key={skill}
                className="rounded-lg border border-grey-100 bg-grey-50 px-4 py-2.5 text-sm leading-5 text-grey-600"
              >
                {skill}
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReportIssueLink
        subject="this career"
        section="CAREER_DETAILS"
        careerId={career.id}
        about={career.title}
      />
    </div>
  );
}
