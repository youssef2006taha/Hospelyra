import { useSelector } from 'react-redux';
import { useOutletContext } from 'react-router-dom';
import PageHeading from '../../components/ui/PageHeading.jsx';

const formatNumber = (value, locale) =>
  typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(locale).format(value)
    : null;

const formatDate = (value, locale) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
};

function Overview({ staticData }) {
  const { activeContext, platformSession, employeeSession } = useSelector((state) => state.auth);
  const { data: dashboard, loading, error, retry, dir } = useOutletContext();
  const language = useSelector((state) => state.lang.current);
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const session =
    activeContext === 'platform' ? platformSession : employeeSession;
  const featureAccess = dashboard?.featureAccess || {};
  const hasEnabledFeatures = Object.values(featureAccess).some((enabled) => enabled === true);

  const metrics = [
    ...(featureAccess.employeeManagement === true && dashboard.employees
      ? [
          ['employees.total', dashboard.employees.total],
          ['employees.active', dashboard.employees.active],
          ['employees.doctors', dashboard.employees.doctors],
        ]
      : []),
    ...(featureAccess.patientManagement === true && dashboard.patients
      ? [['patients.total', dashboard.patients.total]]
      : []),
    ...(featureAccess.sessionManagement === true && dashboard.sessions
      ? [
          ['sessions.approved', dashboard.sessions.byStatus?.approved],
          ['sessions.upcoming', dashboard.sessions.upcomingApproved?.length],
        ]
      : []),
  ];

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle[session?.role] || staticData.subtitle.default}
      />

      {loading && (
        <div className="rounded-2xl border border-border bg-bg-card p-8 text-center text-sm text-text-secondary" role="status">
          {staticData.loading}
        </div>
      )}
      {error && !loading && (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
          <p className="text-sm text-danger">{staticData.error}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
          >
            {staticData.retry}
          </button>
        </div>
      )}
      {!loading && !error && dashboard && (
        <>
          {metrics.length > 0 ? (
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {metrics.map(([key, value]) => {
                const formatted = formatNumber(value, locale);
                return (
                  <article key={key} className="rounded-2xl border border-border bg-bg-card p-5">
                    <p className="text-2xl font-black tracking-tight text-text-primary">
                      {formatted ?? staticData.unavailableValue}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">{staticData.metrics[key]}</p>
                  </article>
                );
              })}
            </section>
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-bg-card p-8 text-center text-sm text-text-secondary">
              {hasEnabledFeatures ? staticData.noMetrics : staticData.noEnabledFeatures}
            </p>
          )}

          <section className="grid gap-5 xl:grid-cols-2">
            {featureAccess.patientManagement === true && dashboard.patients && (
              <article className="rounded-2xl border border-border bg-bg-card p-5">
                <h2 className="font-bold text-text-primary">{staticData.recentPatients.title}</h2>
                {dashboard.patients.recent?.length ? (
                  <ul className="mt-3 divide-y divide-border">
                    {dashboard.patients.recent.map((patient) => (
                      <li key={patient._id} className="flex items-center justify-between gap-3 py-3">
                        <span className="truncate text-sm font-medium text-text-primary">
                          {patient.name || staticData.unavailableValue}
                        </span>
                        <time className="shrink-0 text-xs text-text-muted">
                          {formatDate(patient.createdAt, locale) || staticData.unavailableValue}
                        </time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-text-muted">{staticData.recentPatients.empty}</p>
                )}
              </article>
            )}

            {featureAccess.sessionManagement === true && dashboard.sessions && (
              <article className="rounded-2xl border border-border bg-bg-card p-5">
                <h2 className="font-bold text-text-primary">{staticData.sessions.title}</h2>
                {dashboard.sessions.upcomingApproved?.length ? (
                  <ul className="mt-3 divide-y divide-border">
                    {dashboard.sessions.upcomingApproved.slice(0, 5).map((appointment) => (
                      <li key={appointment._id} className="flex items-center justify-between gap-3 py-3">
                        <span className="text-sm font-medium text-text-primary">
                          {staticData.sessions.types[appointment.type] || appointment.type}
                        </span>
                        <time className="shrink-0 text-xs text-text-muted">
                          {formatDate(appointment.date, locale) || staticData.unavailableValue}
                        </time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-text-muted">{staticData.sessions.empty}</p>
                )}
              </article>
            )}
          </section>

          {dashboard.subscription && (
            <section className="rounded-2xl border border-border bg-bg-card p-5">
              <h2 className="font-bold text-text-primary">{staticData.subscription.title}</h2>
              <dl className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-text-muted">{staticData.subscription.status}</dt>
                  <dd className="mt-1 text-sm font-semibold text-text-primary">
                    {staticData.subscription.statuses[dashboard.subscription.status] ||
                      dashboard.subscription.status ||
                      staticData.unavailableValue}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">{staticData.subscription.plan}</dt>
                  <dd className="mt-1 text-sm font-semibold text-text-primary">
                    {dashboard.subscription.plan?.name || staticData.unavailableValue}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-text-muted">{staticData.subscription.endDate}</dt>
                  <dd className="mt-1 text-sm font-semibold text-text-primary">
                    {formatDate(dashboard.subscription.endDate, locale) || staticData.unavailableValue}
                  </dd>
                </div>
              </dl>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default Overview;
