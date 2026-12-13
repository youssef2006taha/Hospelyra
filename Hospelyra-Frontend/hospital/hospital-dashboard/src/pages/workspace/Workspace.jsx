import { useEffect, useState } from 'react';
import { CalendarClock, ClipboardList, UsersRound } from 'lucide-react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import PageHeading from '../../components/ui/PageHeading.jsx';
import { listSessions } from '../../api/sessions.api.js';

const isFeatureUnavailable = (error) => [
  'FEATURE_NOT_INCLUDED',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_INVALID_DATES',
  'SUBSCRIPTION_NOT_STARTED',
  'PLAN_INACTIVE',
].includes(error.response?.data?.code);

const formatSessionDate = (value, locale) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

function Workspace({ staticData, sessionErrors }) {
  const { activeContext, employeeSession } = useSelector((state) => state.auth);
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(employeeSession?.role === 'doctor');
  const [error, setError] = useState(false);
  const [featureUnavailable, setFeatureUnavailable] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const isDoctor = activeContext === 'employee' && employeeSession?.role === 'doctor';
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';

  useEffect(() => {
    if (!isDoctor) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(false);
      setFeatureUnavailable(false);
      try {
        const response = await listSessions(
          { status: 'approved', from: new Date().toISOString() },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (response?.success !== true || !Array.isArray(response.data?.sessions)) {
          throw new Error('Invalid sessions response');
        }
        setSessions(response.data.sessions);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setSessions([]);
        if (isFeatureUnavailable(requestError)) setFeatureUnavailable(true);
        else setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isDoctor, retryKey]);

  const retry = () => setRetryKey((current) => current + 1);

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={isDoctor ? staticData.doctor.title : staticData.receptionist.title}
        subtitle={isDoctor ? staticData.doctor.subtitle : staticData.receptionist.subtitle}
      />

      {isDoctor ? (
        <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
              <CalendarClock size={19} />
            </div>
            <div>
              <h2 className="font-bold text-text-primary">{staticData.doctor.sessionsTitle}</h2>
              <p className="mt-1 text-sm text-text-secondary">{staticData.doctor.sessionsDescription}</p>
            </div>
          </div>

          {loading && (
            <p className="mt-5 rounded-xl bg-bg-secondary p-5 text-center text-sm text-text-secondary" role="status">
              {staticData.loading}
            </p>
          )}
          {error && !loading && (
            <div className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4" role="alert">
              <p className="text-sm text-danger">{sessionErrors.load}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse"
              >
                {staticData.retry}
              </button>
            </div>
          )}
          {featureUnavailable && !loading && (
            <p className="mt-5 rounded-xl border border-border bg-bg-secondary p-4 text-sm text-text-secondary" role="status">
              {staticData.featureUnavailable}
            </p>
          )}
          {!loading && !error && !featureUnavailable && sessions.length === 0 && (
            <p className="mt-5 rounded-xl border border-dashed border-border p-8 text-center text-sm text-text-muted">
              {staticData.doctor.empty}
            </p>
          )}
          {!loading && !error && !featureUnavailable && sessions.length > 0 && (
            <ul className="mt-5 divide-y divide-border">
              {sessions.slice(0, 5).map((session) => (
                <li key={session._id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-text-primary">
                      {session.patient?.name || staticData.doctor.patientUnavailable}
                    </p>
                    <p className="mt-1 text-sm text-text-secondary">
                      {formatSessionDate(session.date, locale)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-text-secondary">
                    <span className="rounded-full bg-bg-secondary px-3 py-1.5">
                      {staticData.doctor.sessionTypes[session.type] || session.type || '—'}
                    </span>
                    <span className="rounded-full bg-bg-secondary px-3 py-1.5">
                      {staticData.doctor.serviceTypes[session.serviceType] || session.serviceType || '—'}
                    </span>
                    <span className="rounded-full bg-success/10 px-3 py-1.5 font-semibold text-success">
                      {staticData.doctor.statuses[session.status] || session.status}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {[
            {
              to: '/patients',
              icon: UsersRound,
              title: staticData.receptionist.patientsTitle,
              description: staticData.receptionist.patientsDescription,
            },
            {
              to: '/sessions',
              icon: ClipboardList,
              title: staticData.receptionist.sessionsTitle,
              description: staticData.receptionist.sessionsDescription,
            },
          ].map(({ to, icon: Icon, title, description }) => (
            <Link
              key={to}
              to={to}
              className="group rounded-2xl border border-border bg-bg-card p-5 transition-colors hover:border-primary/40"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                <Icon size={19} />
              </div>
              <h2 className="mt-4 font-bold text-text-primary group-hover:text-primary">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-text-secondary">{description}</p>
              <p className="mt-4 text-xs font-medium text-text-muted">{staticData.receptionist.phaseNote}</p>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

export default Workspace;
