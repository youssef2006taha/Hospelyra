import { Building2, CreditCard, RefreshCw, Users, UserRound, CalendarDays } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { getPlatformDashboard } from '../../api/dashboard.api.js';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

const displayCount = (value, locale) =>
  typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(locale).format(value)
    : '—';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const isDashboardResponse = (dashboard) =>
  isRecord(dashboard?.hospitals)
  && typeof dashboard.hospitals.total === 'number'
  && isRecord(dashboard.hospitals.byStatus)
  && isRecord(dashboard.hospitals.pendingApplications)
  && Array.isArray(dashboard.hospitals.pendingApplications.items)
  && isRecord(dashboard?.subscriptions?.byStatus)
  && typeof dashboard?.plans?.active === 'number'
  && typeof dashboard?.patients?.total === 'number'
  && typeof dashboard?.employees?.total === 'number'
  && isRecord(dashboard?.sessions?.byStatus);

function Overview({ staticData }) {
  const theme = useSelector((state) => state.ui.theme);
  const dir = useSelector((state) => state.lang.dir);
  const locale = dir === 'rtl' ? 'ar-SA' : 'en-US';
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestController = useRef(null);
  const errorMessages = useRef(staticData.errors);

  useEffect(() => {
    errorMessages.current = staticData.errors;
  }, [staticData.errors]);

  const loadDashboard = useCallback(async () => {
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    setLoading(true);
    setError('');
    try {
      const response = await getPlatformDashboard({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !isDashboardResponse(response.data)) {
        throw new Error(errorMessages.current.invalidResponse);
      }
      setDashboard(response.data);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setDashboard(null);
      setError(getErrorMessage(requestError, errorMessages.current.load));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadDashboard, 0);
    return () => {
      window.clearTimeout(timer);
      requestController.current?.abort();
    };
  }, [loadDashboard]);

  const hospitalStatus = dashboard?.hospitals?.byStatus || {};
  const subscriptionStatus = dashboard?.subscriptions?.byStatus || {};
  const sessionStatus = dashboard?.sessions?.byStatus || {};
  const hasPlatformData = dashboard && [
    dashboard.hospitals.total,
    dashboard.hospitals.pendingApplications.total,
    dashboard.plans.active,
    dashboard.patients.total,
    dashboard.employees.total,
    ...Object.values(hospitalStatus),
    ...Object.values(subscriptionStatus),
    ...Object.values(sessionStatus),
  ].some((count) => typeof count === 'number' && count > 0);

  const mainStats = [
    {
      key: 'hospitals',
      label: staticData.labels.totalHospitals,
      value: dashboard?.hospitals?.total,
      icon: Building2,
    },
    {
      key: 'activePlans',
      label: staticData.labels.activePlans,
      value: dashboard?.plans?.active,
      icon: CreditCard,
    },
    {
      key: 'patients',
      label: staticData.labels.totalPatients,
      value: dashboard?.patients?.total,
      icon: Users,
    },
    {
      key: 'employees',
      label: staticData.labels.totalEmployees,
      value: dashboard?.employees?.total,
      icon: UserRound,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">
            {staticData.eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-black text-text-primary md:text-4xl">
            {staticData.title}
          </h1>
        </div>
        <div className="rounded-full border border-border bg-bg-surface px-4 py-2 text-sm font-medium text-text-secondary">
          {theme === 'dark' ? staticData.status.dark : staticData.status.light}
        </div>
      </div>

      {loading && (
        <div className="rounded-[24px] border border-border bg-bg-surface p-10 text-center text-text-secondary" role="status">
          {staticData.loading}
        </div>
      )}

      {error && !loading && (
        <div className="rounded-[24px] border border-danger/30 bg-danger/5 p-6" role="alert">
          <p className="text-sm text-danger">{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse"
          >
            <RefreshCw size={16} />
            {staticData.retry}
          </button>
        </div>
      )}

      {!loading && !error && dashboard && (
        <>
          {!hasPlatformData && (
            <p className="rounded-2xl border border-dashed border-border bg-bg-surface p-5 text-center text-sm text-text-secondary">
              {staticData.labels.noPlatformData}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {mainStats.map(({ key, label, value, icon: Icon }) => (
              <div key={key} className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-light">
                  <Icon size={20} className="text-primary" />
                </div>
                <p className="mt-5 text-3xl font-black text-text-primary">{displayCount(value, locale)}</p>
                <p className="mt-2 text-sm text-text-secondary">{label}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <section className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
              <h2 className="text-lg font-bold text-text-primary">{staticData.labels.hospitalStatus}</h2>
              <div className="mt-5 space-y-3">
                {[
                  ['pending', staticData.labels.pending],
                  ['approved', staticData.labels.approved],
                  ['rejected', staticData.labels.rejected],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl bg-bg-secondary px-4 py-3">
                    <span className="text-sm text-text-secondary">{label}</span>
                    <strong className="text-lg text-text-primary">{displayCount(hospitalStatus[key], locale)}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
              <h2 className="text-lg font-bold text-text-primary">{staticData.labels.subscriptionStatus}</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {[
                  ['pending', staticData.labels.pending],
                  ['active', staticData.labels.active],
                  ['expired', staticData.labels.expired],
                  ['cancelled', staticData.labels.cancelled],
                ].map(([key, label]) => (
                  <div key={key} className="rounded-xl bg-bg-secondary px-4 py-3">
                    <p className="text-xs text-text-secondary">{label}</p>
                    <p className="mt-1 text-2xl font-black text-text-primary">{displayCount(subscriptionStatus[key], locale)}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
              <h2 className="text-lg font-bold text-text-primary">{staticData.labels.sessionStatus}</h2>
              <div className="mt-5 space-y-2">
                {[
                  ['requested', staticData.labels.requested],
                  ['approved', staticData.labels.approved],
                  ['rejected', staticData.labels.rejected],
                  ['completed', staticData.labels.completed],
                  ['cancelled', staticData.labels.cancelled],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between text-sm">
                    <span className="text-text-secondary">{label}</span>
                    <strong className="text-text-primary">{displayCount(sessionStatus[key], locale)}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">
                  {staticData.labels.pendingApplications}
                </p>
                <p className="mt-2 text-2xl font-black text-text-primary">
                  {displayCount(dashboard?.hospitals?.pendingApplications?.total, locale)}
                </p>
              </div>
              <Link
                to="/hospitals"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse"
              >
                <CalendarDays size={16} />
                {staticData.labels.reviewApplications}
              </Link>
            </div>
            {(dashboard?.hospitals?.pendingApplications?.items || []).length > 0 ? (
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {dashboard.hospitals.pendingApplications.items.map((hospital) => (
                  <div key={hospital._id} className="rounded-xl border border-border bg-bg-secondary px-4 py-3">
                    <p className="font-semibold text-text-primary">{hospital.name}</p>
                    <p className="mt-1 text-sm text-text-secondary">{hospital.hospitalCode}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-secondary">
                {staticData.labels.noPendingApplications}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default Overview;