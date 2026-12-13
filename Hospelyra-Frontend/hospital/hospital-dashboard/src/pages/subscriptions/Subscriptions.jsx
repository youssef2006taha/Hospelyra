import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CalendarDays, Eye, RefreshCw, Search } from 'lucide-react';
import {
  activateSubscription,
  cancelSubscription,
  getSubscription,
  listSubscriptions,
} from '../../api/subscriptions.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import useDialogAccessibility from '../../components/ui/useDialogAccessibility.js';

const getErrorMessage = (error, fallback) =>
  error.response?.data?.message || error.message || fallback;

const getEntityId = (value) => {
  if (typeof value === 'string') return value;
  return value?._id ? String(value._id) : '';
};

const getHospitalName = (hospital) =>
  hospital && typeof hospital === 'object'
    ? hospital.name || hospital.hospitalCode || '—'
    : '—';

const getPlanName = (plan) =>
  plan && typeof plan === 'object' ? plan.name || '—' : '—';

const formatDate = (value, locale) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
};

function Subscriptions({ staticData }) {
  const dispatch = useDispatch();
  const dir = useSelector((state) => state.lang.dir);
  const locale = dir === 'rtl' ? 'ar-SA' : 'en-US';
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [detail, setDetail] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [busyId, setBusyId] = useState('');
  const listController = useRef(null);
  const detailController = useRef(null);
  const detailRequestId = useRef(0);
  const detailDialog = useRef(null);
  const confirmationDialog = useRef(null);
  const errorMessages = useRef(staticData.errors);

  useEffect(() => {
    errorMessages.current = staticData.errors;
  }, [staticData.errors]);

  const loadSubscriptions = useCallback(async () => {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setLoading(true);
    setError('');
    try {
      const response = await listSubscriptions({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !Array.isArray(response.data?.subscriptions)) {
        throw new Error(errorMessages.current.invalidList);
      }
      setSubscriptions(response.data.subscriptions);
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setSubscriptions([]);
      setError(getErrorMessage(requestError, errorMessages.current.loadList));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadSubscriptions, 0);
    return () => {
      window.clearTimeout(timer);
      listController.current?.abort();
      detailController.current?.abort();
    };
  }, [loadSubscriptions]);

  const filteredSubscriptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return subscriptions.filter((subscription) => {
      const status = String(subscription.status || '');
      const matchesStatus = statusFilter === 'all' || status === statusFilter;
      const hospital = subscription.hospitalId;
      const plan = subscription.planId;
      const searchable = [
        subscription._id,
        status,
        getEntityId(hospital),
        getHospitalName(hospital),
        hospital && typeof hospital === 'object' ? hospital.hospitalCode : '',
        getEntityId(plan),
        getPlanName(plan),
      ].filter(Boolean).join(' ').toLocaleLowerCase();
      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [subscriptions, search, statusFilter]);

  const openDetails = async (subscriptionId) => {
    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    const requestId = ++detailRequestId.current;
    setDetail({ subscriptionId, loading: true, subscription: null, error: '' });
    try {
      const response = await getSubscription(subscriptionId, { signal: controller.signal });
      if (controller.signal.aborted || requestId !== detailRequestId.current) return;
      if (response?.success !== true || !response.data?.subscription) {
        throw new Error(errorMessages.current.invalidDetail);
      }
      setDetail({
        subscriptionId,
        loading: false,
        subscription: response.data.subscription,
        error: '',
      });
    } catch (requestError) {
      if (!controller.signal.aborted && requestId === detailRequestId.current) {
        setDetail({
          subscriptionId,
          loading: false,
          subscription: null,
          error: getErrorMessage(requestError, errorMessages.current.loadDetail),
        });
      }
    }
  };

  const closeDetails = () => {
    detailRequestId.current += 1;
    detailController.current?.abort();
    detailController.current = null;
    setDetail(null);
  };

  useDialogAccessibility(detailDialog, Boolean(detail && !confirmation), closeDetails);
  useDialogAccessibility(
    confirmationDialog,
    Boolean(confirmation),
    () => {
      if (!busyId) setConfirmation(null);
    },
  );

  const processAction = async () => {
    if (!confirmation || busyId) return;
    const { subscription, action } = confirmation;
    const subscriptionId = getEntityId(subscription);
    if (!subscriptionId) {
      setConfirmation(null);
      dispatch(showToast({ message: staticData.errors.missingId, severity: 'error' }));
      return;
    }

    setBusyId(subscriptionId);
    try {
      let response;
      if (action === 'activate') {
        response = await activateSubscription(subscriptionId);
      } else {
        response = await cancelSubscription(subscriptionId);
      }
      if (response?.success !== true || !response.data?.subscription) {
        throw new Error(staticData.errors.invalidActionResponse);
      }
      dispatch(showToast({
        message: action === 'activate' ? staticData.messages.activated : staticData.messages.cancelled,
        severity: 'success',
      }));
      setConfirmation(null);
      closeDetails();
      await loadSubscriptions();
    } catch (requestError) {
      dispatch(showToast({
        message: getErrorMessage(
          requestError,
          action === 'activate' ? staticData.errors.activate : staticData.errors.cancel,
        ),
        severity: 'error',
      }));
      setConfirmation(null);
      closeDetails();
      await loadSubscriptions();
    } finally {
      setBusyId('');
    }
  };

  const canActivate = (subscription) => subscription.status === 'pending';
  const canCancel = (subscription) =>
    subscription.status === 'pending' || subscription.status === 'active';
  const statusLabel = (status) => staticData.statuses[status] || status || '—';
  const statusStyle = (status) => ({
    active: 'bg-success/15 text-success',
    pending: 'bg-warning/15 text-warning',
    expired: 'bg-danger/10 text-danger',
    cancelled: 'bg-bg-hover text-text-secondary',
  }[status] || 'bg-bg-hover text-text-secondary');

  const renderSubscriptionDetails = (subscription) => {
    const hospital = subscription.hospitalId;
    const plan = subscription.planId;
    const detailRows = [
      [staticData.fields.id, getEntityId(subscription)],
      [staticData.fields.status, statusLabel(subscription.status)],
      [staticData.fields.hospital, getHospitalName(hospital)],
      [staticData.fields.hospitalCode, hospital && typeof hospital === 'object' ? hospital.hospitalCode : null],
      [staticData.fields.hospitalStatus, hospital && typeof hospital === 'object'
        ? staticData.hospitalStatuses[hospital.status] || hospital.status
        : null],
      [staticData.fields.plan, getPlanName(plan)],
      [staticData.fields.planPrice, plan && typeof plan === 'object' && typeof plan.price === 'number' ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(plan.price) : null],
      [staticData.fields.planDescription, plan && typeof plan === 'object' ? plan.description : null],
      [staticData.fields.planDuration, plan && typeof plan === 'object' && typeof plan.duration === 'number'
        ? `${new Intl.NumberFormat(locale).format(plan.duration)} ${staticData.durationUnits[plan.durationUnit] || plan.durationUnit || ''}`
        : null],
      [staticData.fields.planType, plan && typeof plan === 'object' && typeof plan.isFree === 'boolean'
        ? plan.isFree ? staticData.planTypes.free : staticData.planTypes.paid
        : null],
      [staticData.fields.planStatus, plan && typeof plan === 'object' && typeof plan.isActive === 'boolean'
        ? plan.isActive ? staticData.planStatuses.active : staticData.planStatuses.inactive
        : null],
      [staticData.fields.startDate, formatDate(subscription.startDate, locale)],
      [staticData.fields.endDate, formatDate(subscription.endDate, locale)],
      [staticData.fields.createdAt, formatDate(subscription.createdAt, locale)],
      [staticData.fields.updatedAt, formatDate(subscription.updatedAt, locale)],
    ];

    return (
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {detailRows.map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl bg-bg-secondary p-3">
            <dt className="text-xs text-text-muted">{label}</dt>
            <dd className="mt-1 break-words whitespace-pre-wrap text-sm font-semibold text-text-primary">
              {value === null || value === undefined || value === '' ? '—' : value}
            </dd>
          </div>
        ))}
      </dl>
    );
  };

  return (
    <div className="space-y-6" dir={dir}>
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">{staticData.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-black text-text-primary md:text-4xl">{staticData.title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">{staticData.description}</p>
      </header>

      {error && (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4" role="alert">
          <p className="text-sm text-danger">{error}</p>
          <button
            type="button"
            onClick={() => loadSubscriptions()}
            disabled={loading}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
          >
            <RefreshCw size={15} />
            {staticData.actions.retry}
          </button>
        </div>
      )}

      {!loading && !error && (
        <section className="grid gap-3 rounded-[24px] border border-border bg-bg-surface p-4 md:grid-cols-[minmax(0,1fr)_220px]">
          <label className="relative block">
            <span className="sr-only">{staticData.filters.searchLabel}</span>
            <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={staticData.filters.search}
              className="w-full rounded-xl border border-border bg-bg-secondary py-2.5 ps-10 pe-3 text-start text-sm text-text-primary outline-none focus:border-primary"
            />
          </label>
          <label>
            <span className="sr-only">{staticData.filters.statusLabel}</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-xl border border-border bg-bg-secondary px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary"
            >
              <option value="all">{staticData.filters.allStatuses}</option>
              {['pending', 'active', 'expired', 'cancelled'].map((status) => (
                <option key={status} value={status}>{statusLabel(status)}</option>
              ))}
            </select>
          </label>
        </section>
      )}

      {loading && (
        <div className="rounded-[24px] border border-border bg-bg-surface p-10 text-center text-text-secondary" role="status">
          {staticData.loading}
        </div>
      )}

      {!loading && !error && subscriptions.length === 0 && (
        <div className="rounded-[24px] border border-dashed border-border bg-bg-surface px-4 py-12 text-center text-text-secondary">
          {staticData.empty}
        </div>
      )}

      {!loading && !error && subscriptions.length > 0 && filteredSubscriptions.length === 0 && (
        <div className="rounded-[24px] border border-dashed border-border bg-bg-surface px-4 py-12 text-center text-text-secondary">
          {staticData.noMatches}
        </div>
      )}

      {!loading && !error && filteredSubscriptions.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredSubscriptions.map((subscription) => {
            const subscriptionId = getEntityId(subscription);
            return (
              <article key={subscriptionId} className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-black text-text-primary">
                      {getHospitalName(subscription.hospitalId)}
                    </h2>
                    <p className="mt-1 text-sm text-text-secondary">{getPlanName(subscription.planId)}</p>
                    {subscription.hospitalId && typeof subscription.hospitalId === 'object' && subscription.hospitalId.hospitalCode && (
                      <p className="mt-1 text-xs text-text-muted">{subscription.hospitalId.hospitalCode}</p>
                    )}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(subscription.status)}`}>
                    {statusLabel(subscription.status)}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-bg-secondary p-4">
                  <div>
                    <p className="text-xs text-text-muted">{staticData.fields.startDate}</p>
                    <p className="mt-1 text-sm font-semibold text-text-primary">{formatDate(subscription.startDate, locale)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-text-muted">{staticData.fields.endDate}</p>
                    <p className="mt-1 text-sm font-semibold text-text-primary">{formatDate(subscription.endDate, locale)}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => openDetails(subscriptionId)}
                    className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:bg-bg-hover"
                  >
                    <Eye size={15} />
                    {staticData.actions.details}
                  </button>
                  <div className="flex flex-wrap gap-2">
                    {canActivate(subscription) && (
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => setConfirmation({ action: 'activate', subscription })}
                        className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
                      >
                        {staticData.actions.activate}
                      </button>
                    )}
                    {canCancel(subscription) && (
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => setConfirmation({ action: 'cancel', subscription })}
                        className="rounded-lg border border-danger/30 px-3 py-2 text-sm font-semibold text-danger hover:bg-danger/5 disabled:opacity-60"
                      >
                        {staticData.actions.cancelSubscription}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
          <section
            ref={detailDialog}
            tabIndex={-1}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-border bg-bg-surface p-6 shadow-xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-detail-title"
            aria-describedby={detail.error ? 'subscription-detail-error' : undefined}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{staticData.details.eyebrow}</p>
                <h2 id="subscription-detail-title" className="mt-2 text-2xl font-black text-text-primary">
                  {detail.subscription ? getHospitalName(detail.subscription.hospitalId) : staticData.details.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                aria-label={staticData.actions.close}
                className="rounded-lg border border-border px-3 py-2 text-sm text-text-secondary hover:bg-bg-hover"
              >
                {staticData.actions.close}
              </button>
            </div>

            {detail.loading && (
              <p className="py-10 text-center text-text-secondary" role="status">{staticData.details.loading}</p>
            )}
            {detail.error && (
              <div className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4" role="alert">
                <p id="subscription-detail-error" className="text-sm text-danger">{detail.error}</p>
                <button
                  type="button"
                  onClick={() => openDetails(detail.subscriptionId)}
                  className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse"
                >
                  {staticData.actions.retry}
                </button>
              </div>
            )}
            {detail.subscription && !detail.loading && (
              <>
                {renderSubscriptionDetails(detail.subscription)}
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  {canActivate(detail.subscription) && (
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => setConfirmation({ action: 'activate', subscription: detail.subscription })}
                      className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60"
                    >
                      {staticData.actions.activate}
                    </button>
                  )}
                  {canCancel(detail.subscription) && (
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => setConfirmation({ action: 'cancel', subscription: detail.subscription })}
                      className="rounded-lg border border-danger/30 px-4 py-2.5 text-sm font-semibold text-danger disabled:opacity-60"
                    >
                      {staticData.actions.cancelSubscription}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {confirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
          <section
            ref={confirmationDialog}
            tabIndex={-1}
            className="w-full max-w-md rounded-[24px] border border-border bg-bg-surface p-6 shadow-xl outline-none"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="subscription-confirm-title"
            aria-describedby={confirmation.action === 'activate'
              ? 'subscription-confirm-message subscription-confirm-conditions'
              : 'subscription-confirm-message'}
          >
            <h2 id="subscription-confirm-title" className="text-xl font-black text-text-primary">
              {confirmation.action === 'activate' ? staticData.confirm.activateTitle : staticData.confirm.cancelTitle}
            </h2>
            <p id="subscription-confirm-message" className="mt-3 text-sm leading-6 text-text-secondary">
              {confirmation.action === 'activate'
                ? staticData.confirm.activateMessage
                : staticData.confirm.cancelMessage}
            </p>
            {confirmation.action === 'activate' && (
              <p id="subscription-confirm-conditions" className="mt-3 flex items-start gap-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">
                <CalendarDays size={16} className="mt-0.5 shrink-0" />
                {staticData.confirm.activationConditions}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                disabled={Boolean(busyId)}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text-secondary disabled:opacity-60"
              >
                {staticData.actions.close}
              </button>
              <button
                type="button"
                onClick={processAction}
                disabled={Boolean(busyId)}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60 ${
                  confirmation.action === 'cancel' ? 'bg-danger' : 'bg-primary'
                }`}
              >
                {busyId
                  ? staticData.actions.processing
                  : confirmation.action === 'activate'
                    ? staticData.actions.activate
                    : staticData.actions.cancelSubscription}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
