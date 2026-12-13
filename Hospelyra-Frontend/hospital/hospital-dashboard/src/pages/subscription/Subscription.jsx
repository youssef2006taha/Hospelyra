import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { getCurrentSubscription, subscribeToPlan } from '../../api/subscriptions.api.js';
import { listActivePlans } from '../../api/plans.api.js';
import AccessibleDialog from '../../components/ui/AccessibleDialog.jsx';
import PageHeading from '../../components/ui/PageHeading.jsx';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = (value) => typeof value === 'string' && value.trim().length > 0;
const relationId = (value) => (isRecord(value) ? value._id : value);
const durationUnits = new Set(['day', 'month', 'year']);

const isPlan = (plan) => (
  isRecord(plan)
  && hasText(plan._id)
  && hasText(plan.name)
);

const isSubscription = (subscription) => (
  isRecord(subscription)
  && hasText(subscription._id)
  && subscription.status === 'active'
  && isPlan(subscription.planId)
);

const statusErrorKey = (status) => {
  if (status === 400) return 'badRequest';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status >= 500) return 'server';
  return 'network';
};

const formatDate = (value, locale) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
};

const formatNumber = (value, locale) => (
  typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(locale).format(value)
    : null
);

function PlanFacts({ plan, messages, locale }) {
  const price = formatNumber(plan.price, locale);
  const duration = Number.isInteger(plan.duration) && plan.duration > 0
    && durationUnits.has(plan.durationUnit)
    ? `${formatNumber(plan.duration, locale)} ${messages.durationUnits[plan.durationUnit][plan.duration === 1 ? 'one' : 'other']}`
    : null;
  const features = Array.isArray(plan.features)
    ? plan.features.filter((feature) => hasText(feature))
    : null;

  return (
    <div className="mt-4 space-y-4">
      {hasText(plan.description) && (
        <p className="text-sm leading-6 text-text-secondary">{plan.description}</p>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        {price !== null && (
          <div>
            <dt className="text-xs text-text-muted">{messages.fields.price}</dt>
            <dd className="mt-1 text-sm font-semibold text-text-primary">{price}</dd>
          </div>
        )}
        {duration && (
          <div>
            <dt className="text-xs text-text-muted">{messages.fields.duration}</dt>
            <dd className="mt-1 text-sm font-semibold text-text-primary">{duration}</dd>
          </div>
        )}
        {typeof plan.isFree === 'boolean' && (
          <div>
            <dt className="text-xs text-text-muted">{messages.fields.planType}</dt>
            <dd className="mt-1 text-sm font-semibold text-text-primary">
              {plan.isFree ? messages.planTypes.free : messages.planTypes.paid}
            </dd>
          </div>
        )}
      </dl>
      {features && (
        <div>
          <h3 className="text-xs font-semibold text-text-muted">{messages.fields.features}</h3>
          {features.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">
              {features.map((feature) => (
                <li
                  key={feature}
                  className="rounded-full bg-bg-hover px-3 py-1.5 text-xs font-medium text-text-secondary"
                >
                  {messages.featureLabels[feature] || feature}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-text-secondary">{messages.noFeatures}</p>
          )}
        </div>
      )}
    </div>
  );
}

function Subscription({ staticData }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const auth = useSelector((state) => state.auth);
  const isHospitalAccount = auth.activeContext === 'platform'
    && auth.platformSession?.role === 'hospitalAccount';
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const [currentState, setCurrentState] = useState({
    loading: true,
    subscription: null,
    noActiveSubscription: false,
    error: '',
  });
  const [plansState, setPlansState] = useState({ loading: true, plans: [], error: '' });
  const [retryKey, setRetryKey] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!isHospitalAccount) return undefined;
    const controller = new AbortController();

    const loadCurrentSubscription = async () => {
      try {
        const response = await getCurrentSubscription({ signal: controller.signal });
        if (controller.signal.aborted) return;
        const subscription = response?.success === true ? response.data?.subscription : null;
        if (!isSubscription(subscription)) {
          setCurrentState({
            loading: false,
            subscription: null,
            noActiveSubscription: false,
            error: 'invalidSubscription',
          });
          return;
        }
        setCurrentState({
          loading: false,
          subscription,
          noActiveSubscription: false,
          error: '',
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error.response?.status === 404) {
          setCurrentState({
            loading: false,
            subscription: null,
            noActiveSubscription: true,
            error: '',
          });
          return;
        }
        setCurrentState({
          loading: false,
          subscription: null,
          noActiveSubscription: false,
          error: statusErrorKey(error.response?.status),
        });
      }
    };

    const loadPlans = async () => {
      try {
        const response = await listActivePlans({ signal: controller.signal });
        if (controller.signal.aborted) return;
        const plans = response?.success === true ? response.data?.plans : null;
        if (!Array.isArray(plans) || plans.some((plan) => (
          !isPlan(plan) || typeof plan.isActive !== 'boolean'
        ))) {
          setPlansState({ loading: false, plans: [], error: 'invalidPlans' });
          return;
        }
        setPlansState({
          loading: false,
          plans: plans.filter((plan) => plan.isActive === true),
          error: '',
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setPlansState({
          loading: false,
          plans: [],
          error: statusErrorKey(error.response?.status),
        });
      }
    };

    void loadCurrentSubscription();
    void loadPlans();
    return () => controller.abort();
  }, [isHospitalAccount, retryKey]);

  const retry = () => {
    setCurrentState({
      loading: true,
      subscription: null,
      noActiveSubscription: false,
      error: '',
    });
    setPlansState({ loading: true, plans: [], error: '' });
    setRetryKey((current) => current + 1);
  };

  const currentPlanId = relationId(currentState.subscription?.planId);
  const currentIsVerified = Boolean(
    currentState.subscription || currentState.noActiveSubscription,
  );
  const selectedIsCurrent = Boolean(selectedPlan && currentPlanId === selectedPlan._id);

  const closeConfirmation = () => {
    if (submittingRef.current) return;
    setSelectedPlan(null);
    setSubmitError('');
  };

  const openConfirmation = (plan) => {
    if (!currentIsVerified || currentState.loading || submittingRef.current) return;
    if (relationId(currentState.subscription?.planId) === plan._id) return;
    setSelectedPlan(plan);
    setSubmitError('');
  };

  const confirmSubscription = async () => {
    if (!selectedPlan || submittingRef.current || !currentIsVerified || selectedIsCurrent) return;

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const response = await subscribeToPlan(selectedPlan._id);
      const created = response?.data?.subscription;
      if (
        response?.success !== true
        || !isRecord(created)
        || created.status !== 'active'
        || relationId(created.planId) !== selectedPlan._id
      ) {
        setSubmitError('invalidResponse');
        retry();
        return;
      }
      setSelectedPlan(null);
      dispatch(showToast({ message: staticData.feedback.changed, severity: 'success' }));
      retry();
    } catch (error) {
      setSubmitError(statusErrorKey(error.response?.status));
      retry();
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const statusLabel = (status) => (
    staticData.statuses[status] || status || staticData.unavailable
  );

  if (!isHospitalAccount) {
    return (
      <div dir={dir} className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
        <p className="text-sm text-danger">{staticData.accessDenied}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
      />

      <section className="rounded-2xl border border-border bg-bg-card p-5 md:p-6" aria-busy={currentState.loading}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-text-primary">{staticData.current.title}</h2>
          <button
            type="button"
            onClick={retry}
            disabled={currentState.loading || plansState.loading || submitting}
            className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-text-primary transition hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {currentState.loading || plansState.loading ? staticData.refreshing : staticData.refresh}
          </button>
        </div>

        {currentState.loading && (
          <p className="mt-4 text-sm text-text-secondary" role="status">{staticData.current.loading}</p>
        )}
        {currentState.error && !currentState.loading && (
          <div className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4" role="alert">
            <p className="text-sm text-danger">{staticData.errors[currentState.error]}</p>
            <button
              type="button"
              onClick={retry}
              disabled={plansState.loading}
              className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {staticData.retry}
            </button>
          </div>
        )}
        {currentState.noActiveSubscription && !currentState.loading && (
          <p className="mt-4 rounded-xl border border-border bg-bg-secondary p-4 text-sm leading-6 text-text-secondary" role="status">
            {staticData.current.none}
          </p>
        )}
        {currentState.subscription && !currentState.loading && (
          <div className="mt-4">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs text-text-muted">{staticData.fields.status}</dt>
                <dd className="mt-1 text-sm font-semibold text-text-primary">
                  {statusLabel(currentState.subscription.status)}
                </dd>
              </div>
              {formatDate(currentState.subscription.startDate, locale) && (
                <div>
                  <dt className="text-xs text-text-muted">{staticData.fields.startDate}</dt>
                  <dd className="mt-1 text-sm font-semibold text-text-primary">
                    {formatDate(currentState.subscription.startDate, locale)}
                  </dd>
                </div>
              )}
              {formatDate(currentState.subscription.endDate, locale) && (
                <div>
                  <dt className="text-xs text-text-muted">{staticData.fields.endDate}</dt>
                  <dd className="mt-1 text-sm font-semibold text-text-primary">
                    {formatDate(currentState.subscription.endDate, locale)}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-5 border-t border-border pt-4">
              <h3 className="font-semibold text-text-primary">
                {currentState.subscription.planId.name}
              </h3>
              <PlanFacts
                plan={currentState.subscription.planId}
                messages={staticData}
                locale={locale}
              />
            </div>
          </div>
        )}
      </section>

      <section className="space-y-4" aria-busy={plansState.loading}>
        <div>
          <h2 className="text-lg font-bold text-text-primary">{staticData.plans.title}</h2>
          <p className="mt-1 text-sm text-text-secondary">{staticData.plans.subtitle}</p>
        </div>
        {plansState.loading && (
          <p className="rounded-2xl border border-border bg-bg-card p-6 text-sm text-text-secondary" role="status">
            {staticData.plans.loading}
          </p>
        )}
        {plansState.error && !plansState.loading && (
          <div className="rounded-2xl border border-danger/30 bg-danger/5 p-5" role="alert">
            <p className="text-sm text-danger">{staticData.errors[plansState.error]}</p>
            <button
              type="button"
              onClick={retry}
              disabled={currentState.loading}
              className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
            >
              {staticData.retry}
            </button>
          </div>
        )}
        {!plansState.loading && !plansState.error && plansState.plans.length === 0 && (
          <p className="rounded-2xl border border-border bg-bg-card p-6 text-sm text-text-secondary" role="status">
            {staticData.plans.empty}
          </p>
        )}
        {!plansState.loading && !plansState.error && plansState.plans.length > 0 && (
          <div className="grid gap-4 lg:grid-cols-2">
            {plansState.plans.map((plan) => {
              const isCurrentPlan = currentPlanId === plan._id;
              const changeUnavailable = !currentIsVerified || currentState.loading || Boolean(currentState.error);
              return (
                <article key={plan._id} className="rounded-2xl border border-border bg-bg-card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="text-base font-bold text-text-primary">{plan.name}</h3>
                    {isCurrentPlan && (
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                        {staticData.current.currentPlan}
                      </span>
                    )}
                  </div>
                  <PlanFacts plan={plan} messages={staticData} locale={locale} />
                  {isCurrentPlan ? (
                    <p className="mt-5 text-sm font-medium text-primary" role="status">
                      {staticData.current.alreadyCurrent}
                    </p>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openConfirmation(plan)}
                        disabled={changeUnavailable || plansState.loading || submitting}
                        className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {staticData.choosePlan}
                      </button>
                      {changeUnavailable && (
                        <p className="mt-2 text-xs text-text-muted">
                          {staticData.current.changeUnavailable}
                        </p>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedPlan && (
        <AccessibleDialog labelledBy="subscription-confirm-title" onClose={closeConfirmation}>
          <div className="p-6">
            <h2 id="subscription-confirm-title" className="text-lg font-bold text-text-primary">
              {staticData.confirmation.title}
            </h2>
            <p className="mt-3 text-sm text-text-secondary">
              {staticData.confirmation.selectedPlan}: <strong>{selectedPlan.name}</strong>
            </p>
            <ul className="mt-4 list-disc space-y-2 ps-5 text-sm leading-6 text-text-secondary">
              <li>{staticData.confirmation.immediate}</li>
              {currentState.subscription && <li>{staticData.confirmation.replacement}</li>}
              <li>{staticData.confirmation.noPayment}</li>
            </ul>
            {selectedIsCurrent && (
              <p className="mt-4 text-sm font-medium text-primary" role="status">
                {staticData.current.alreadyCurrent}
              </p>
            )}
            {submitError && (
              <p className="mt-4 text-sm text-danger" role="alert">
                {staticData.errors[submitError]}
              </p>
            )}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={closeConfirmation}
                disabled={submitting}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-primary disabled:opacity-60"
              >
                {staticData.confirmation.cancel}
              </button>
              <button
                type="button"
                onClick={confirmSubscription}
                disabled={submitting || selectedIsCurrent || !currentIsVerified}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? staticData.confirmation.submitting : staticData.confirmation.confirm}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </div>
  );
}

export default Subscription;
