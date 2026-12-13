import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Check, Eye, PencilLine, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  createPlan,
  deletePlan,
  getPlan,
  listPlans,
  setPlanStatus,
  updatePlan,
} from '../../api/plans.api.js';
import { listFeatures } from '../../api/features.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import PlanForm from './PlanForm.jsx';
import useDialogAccessibility from '../../components/ui/useDialogAccessibility.js';

const errorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

const formatPrice = (price, isArabic) => {
  if (typeof price !== 'number' || !Number.isFinite(price)) return '—';
  return new Intl.NumberFormat(isArabic ? 'ar-SA' : 'en-US', {
    maximumFractionDigits: 2,
  }).format(price);
};

const formatDate = (value, isArabic) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(isArabic ? 'ar-SA' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

function Plans({ staticData }) {
  const dispatch = useDispatch();
  const dir = useSelector((state) => state.lang.dir);
  const isArabic = dir === 'rtl';
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState('');
  const [features, setFeatures] = useState([]);
  const [featuresLoading, setFeaturesLoading] = useState(true);
  const [featuresError, setFeaturesError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [formState, setFormState] = useState(null);
  const [detailState, setDetailState] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [openingPlanId, setOpeningPlanId] = useState('');
  const [mutationLoading, setMutationLoading] = useState(false);
  const detailRequestId = useRef(0);
  const editRequestId = useRef(0);
  const plansController = useRef(null);
  const featuresController = useRef(null);
  const detailController = useRef(null);
  const editController = useRef(null);
  const detailDialog = useRef(null);
  const confirmationDialog = useRef(null);
  const errorMessages = useRef(staticData.errors);

  useEffect(() => {
    errorMessages.current = staticData.errors;
  }, [staticData.errors]);

  const loadPlans = useCallback(async () => {
    plansController.current?.abort();
    const controller = new AbortController();
    plansController.current = controller;
    setPlansLoading(true);
    setPlansError('');
    try {
      const response = await listPlans({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !Array.isArray(response.data?.plans)) {
        throw new Error(errorMessages.current.invalidPlansResponse);
      }
      setPlans(response.data.plans);
    } catch (error) {
      if (controller.signal.aborted) return;
      setPlans([]);
      setPlansError(errorMessage(error, errorMessages.current.loadPlans));
    } finally {
      if (!controller.signal.aborted) setPlansLoading(false);
    }
  }, []);

  const loadFeatures = useCallback(async () => {
    featuresController.current?.abort();
    const controller = new AbortController();
    featuresController.current = controller;
    setFeaturesLoading(true);
    setFeaturesError('');
    try {
      const response = await listFeatures({ signal: controller.signal });
      if (controller.signal.aborted) return;
      if (response?.success !== true || !Array.isArray(response.data?.features)) {
        throw new Error(errorMessages.current.invalidFeaturesResponse);
      }
      if (!response.data.features.every((feature) =>
        typeof feature?.key === 'string'
        && typeof feature.displayName === 'string'
        && typeof feature.description === 'string')) {
        throw new Error(errorMessages.current.invalidFeaturesResponse);
      }
      setFeatures(response.data.features);
    } catch (error) {
      if (controller.signal.aborted) return;
      setFeatures([]);
      setFeaturesError(errorMessage(error, errorMessages.current.loadFeatures));
    } finally {
      if (!controller.signal.aborted) setFeaturesLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadPlans();
      loadFeatures();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      plansController.current?.abort();
      featuresController.current?.abort();
      detailController.current?.abort();
      editController.current?.abort();
    };
  }, [loadFeatures, loadPlans]);

  const filteredPlans = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return plans.filter((plan) => {
      const matchesSearch = !query || String(plan.name || '').toLocaleLowerCase().includes(query);
      const matchesStatus = statusFilter === 'all'
        || (statusFilter === 'active' ? plan.isActive === true : plan.isActive === false);
      const matchesType = typeFilter === 'all'
        || (typeFilter === 'free' ? plan.isFree === true : plan.isFree === false);
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [plans, search, statusFilter, typeFilter]);

  const openDetails = async (planId) => {
    if (openingPlanId || mutationLoading) return;
    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    const requestId = ++detailRequestId.current;
    setDetailState({ planId, loading: true, plan: null, error: '' });
    try {
      const response = await getPlan(planId, { signal: controller.signal });
      if (controller.signal.aborted || requestId !== detailRequestId.current) return;
      if (response?.success !== true || !response.data?.plan) {
        throw new Error(staticData.errors.invalidPlanResponse);
      }
      setDetailState({ planId, loading: false, plan: response.data.plan, error: '' });
    } catch (error) {
      if (!controller.signal.aborted && requestId === detailRequestId.current) {
        setDetailState({
          planId,
          loading: false,
          plan: null,
          error: errorMessage(error, staticData.errors.loadPlan),
        });
      }
    }
  };

  const openEdit = async (planId, returnToDetails = false) => {
    if (openingPlanId || mutationLoading) return;
    editController.current?.abort();
    const controller = new AbortController();
    editController.current = controller;
    const requestId = ++editRequestId.current;
    setOpeningPlanId(planId);
    try {
      const response = await getPlan(planId, { signal: controller.signal });
      if (controller.signal.aborted || requestId !== editRequestId.current) return;
      if (response?.success !== true || !response.data?.plan) {
        throw new Error(staticData.errors.invalidPlanResponse);
      }
      setFormState({
        mode: 'edit',
        plan: response.data.plan,
        returnToDetails,
      });
    } catch (error) {
      if (controller.signal.aborted || requestId !== editRequestId.current) return;
      dispatch(showToast({
        message: errorMessage(error, staticData.errors.loadPlan),
        severity: 'error',
      }));
    } finally {
      if (requestId === editRequestId.current) setOpeningPlanId('');
    }
  };

  const submitForm = async (payload) => {
    try {
      const response = formState.mode === 'create'
        ? await createPlan(payload)
        : await updatePlan(formState.plan._id, payload);
      const plan = response?.data?.plan;
      if (response?.success !== true || !plan) {
        throw new Error(staticData.errors.invalidPlanResponse);
      }
      dispatch(showToast({
        message: formState.mode === 'create'
          ? staticData.messages.created
          : staticData.messages.updated,
        severity: 'success',
      }));
      if (formState.returnToDetails) {
        setDetailState({ planId: plan._id, loading: false, plan, error: '' });
      }
      setFormState(null);
      await loadPlans();
    } catch (error) {
      dispatch(showToast({
        message: errorMessage(error, staticData.errors.savePlan),
        severity: 'error',
      }));
      await loadPlans();
      throw error;
    }
  };

  const runConfirmedAction = async () => {
    if (!confirmAction || mutationLoading) return;
    setMutationLoading(true);
    try {
      if (confirmAction.type === 'delete') {
        const response = await deletePlan(confirmAction.plan._id);
        if (response?.success !== true) throw new Error(staticData.errors.deletePlan);
        setPlans((current) => current.filter((plan) => plan._id !== confirmAction.plan._id));
        if (detailState?.plan?._id === confirmAction.plan._id) setDetailState(null);
        dispatch(showToast({ message: staticData.messages.deleted, severity: 'success' }));
        await loadPlans();
      } else {
        const response = await setPlanStatus(
          confirmAction.plan._id,
          confirmAction.nextIsActive,
        );
        const updatedPlan = response?.data?.plan;
        if (response?.success !== true || !updatedPlan) {
          throw new Error(staticData.errors.invalidPlanResponse);
        }
        setPlans((current) => current.map((plan) =>
          plan._id === updatedPlan._id ? updatedPlan : plan,
        ));
        if (detailState?.plan?._id === updatedPlan._id) {
          setDetailState({ planId: updatedPlan._id, loading: false, plan: updatedPlan, error: '' });
        }
        dispatch(showToast({
          message: updatedPlan.isActive
            ? staticData.messages.activated
            : staticData.messages.deactivated,
          severity: 'success',
        }));
        await loadPlans();
      }
      setConfirmAction(null);
    } catch (error) {
      dispatch(showToast({
        message: errorMessage(
          error,
          confirmAction.type === 'delete'
            ? staticData.errors.deletePlan
            : staticData.errors.changeStatus,
        ),
        severity: 'error',
      }));
      setConfirmAction(null);
      await loadPlans();
    } finally {
      setMutationLoading(false);
    }
  };

  const closeDetails = () => {
    detailRequestId.current += 1;
    detailController.current?.abort();
    detailController.current = null;
    setDetailState(null);
  };

  const localizedFeatures = useMemo(() => features.map((feature) => {
    const translation = staticData.featureRegistry[feature.key];
    return {
      ...feature,
      displayName: translation?.name || (isArabic ? feature.key : feature.displayName || feature.key),
      description: translation?.description
        || (isArabic ? staticData.unknownFeatureDescription : feature.description),
    };
  }), [features, isArabic, staticData.featureRegistry, staticData.unknownFeatureDescription]);
  const featureByKey = useMemo(
    () => new Map(localizedFeatures.map((feature) => [feature.key, feature])),
    [localizedFeatures],
  );
  const featureName = (key) =>
    featureByKey.get(key)?.displayName || staticData.featureRegistry[key]?.name || key;
  const featureDescription = (key) =>
    featureByKey.get(key)?.description
    || staticData.featureRegistry[key]?.description
    || (isArabic ? staticData.unknownFeatureDescription : '');

  useDialogAccessibility(
    detailDialog,
    Boolean(detailState && !formState && !confirmAction),
    closeDetails,
  );
  useDialogAccessibility(
    confirmationDialog,
    Boolean(confirmAction),
    () => {
      if (!mutationLoading) setConfirmAction(null);
    },
  );

  return (
    <div className="space-y-6" dir={dir}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">{staticData.eyebrow}</p>
          <h1 className="mt-2 text-3xl font-black text-text-primary md:text-4xl">{staticData.title}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">{staticData.description}</p>
        </div>
        <button
          type="button"
          onClick={() => setFormState({ mode: 'create', plan: null, returnToDetails: false })}
          disabled={Boolean(openingPlanId) || mutationLoading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-text-inverse hover:bg-primary-hover"
        >
          <Plus size={17} />
          {staticData.actions.create}
        </button>
      </header>

      {plansError && (
        <div className="rounded-2xl border border-danger/30 bg-danger/5 p-4" role="alert">
          <p className="text-sm text-danger">{plansError}</p>
          <button
            type="button"
            onClick={() => loadPlans()}
            disabled={plansLoading}
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse disabled:opacity-60"
          >
            <RefreshCw size={15} />
            {staticData.actions.retry}
          </button>
        </div>
      )}

      <section className="rounded-[24px] border border-border bg-bg-surface p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_200px]">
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
          <label className="text-sm text-text-secondary">
            <span className="sr-only">{staticData.filters.statusLabel}</span>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-xl border border-border bg-bg-secondary px-3 py-2.5 text-text-primary outline-none focus:border-primary"
            >
              <option value="all">{staticData.filters.allStatuses}</option>
              <option value="active">{staticData.status.active}</option>
              <option value="inactive">{staticData.status.inactive}</option>
            </select>
          </label>
          <label className="text-sm text-text-secondary">
            <span className="sr-only">{staticData.filters.typeLabel}</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="w-full rounded-xl border border-border bg-bg-secondary px-3 py-2.5 text-text-primary outline-none focus:border-primary"
            >
              <option value="all">{staticData.filters.allTypes}</option>
              <option value="free">{staticData.types.free}</option>
              <option value="paid">{staticData.types.paid}</option>
            </select>
          </label>
        </div>
      </section>

      {plansLoading && (
        <div className="rounded-[24px] border border-border bg-bg-surface p-10 text-center text-text-secondary" role="status">
          {staticData.loading}
        </div>
      )}

      {!plansLoading && plans.length === 0 && !plansError && (
        <div className="rounded-[24px] border border-dashed border-border bg-bg-surface px-4 py-12 text-center text-text-secondary">
          {staticData.empty}
        </div>
      )}

      {!plansLoading && plans.length > 0 && filteredPlans.length === 0 && (
        <div className="rounded-[24px] border border-dashed border-border bg-bg-surface px-4 py-12 text-center text-text-secondary">
          {staticData.noMatches}
        </div>
      )}

      {!plansLoading && filteredPlans.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredPlans.map((plan) => (
            <article key={plan._id} className="rounded-[24px] border border-border bg-bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-xl font-black text-text-primary">{plan.name || '—'}</h2>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-secondary">
                    {plan.description || staticData.noDescription}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    plan.isActive === true ? 'bg-success/15 text-success' : 'bg-bg-hover text-text-secondary'
                  }`}>
                    {plan.isActive === true ? staticData.status.active : staticData.status.inactive}
                  </span>
                  <span className="rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary">
                    {plan.isFree === true ? staticData.types.free : staticData.types.paid}
                  </span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-bg-secondary p-4">
                <div>
                  <p className="text-xs text-text-muted">{staticData.fields.price}</p>
                  <p className="mt-1 font-bold text-text-primary">{formatPrice(plan.price, isArabic)}</p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">{staticData.fields.duration}</p>
                  <p className="mt-1 font-bold text-text-primary">
                    {typeof plan.duration === 'number'
                      ? `${new Intl.NumberFormat(isArabic ? 'ar-SA' : 'en-US').format(plan.duration)} ${staticData.units[plan.durationUnit] || plan.durationUnit || ''}`
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{staticData.fields.features}</p>
                {Array.isArray(plan.features) && plan.features.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {plan.features.map((key) => (
                      <li key={key} className="rounded-full border border-border bg-bg-secondary px-3 py-1 text-xs text-text-secondary">
                        {featureName(key)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-text-muted">{staticData.noFeaturesAssigned}</p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => openDetails(plan._id)}
                  disabled={Boolean(openingPlanId) || mutationLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:bg-bg-hover"
                >
                  <Eye size={15} />
                  {staticData.actions.details}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(plan._id)}
                  disabled={Boolean(openingPlanId) || mutationLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-primary hover:bg-bg-hover disabled:opacity-60"
                >
                  <PencilLine size={15} />
                  {openingPlanId === plan._id ? staticData.actions.loading : staticData.actions.edit}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction({
                    type: 'status',
                    plan,
                    nextIsActive: plan.isActive !== true,
                  })}
                  disabled={Boolean(openingPlanId) || mutationLoading || plan.isActive !== true && plan.isActive !== false}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary-light disabled:opacity-60"
                >
                  <Check size={15} />
                  {plan.isActive === true ? staticData.actions.deactivate : staticData.actions.activate}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction({ type: 'delete', plan })}
                  disabled={Boolean(openingPlanId) || mutationLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-danger/30 px-3 py-2 text-sm font-semibold text-danger hover:bg-danger/5 disabled:opacity-60"
                >
                  <Trash2 size={15} />
                  {staticData.actions.delete}
                </button>
              </div>
              <p className="mt-3 text-xs text-text-muted">
                {staticData.fields.created}: {formatDate(plan.createdAt, isArabic)}
                {plan.updatedAt && ` · ${staticData.fields.updated}: ${formatDate(plan.updatedAt, isArabic)}`}
              </p>
            </article>
          ))}
        </div>
      )}

      {detailState && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
          <section
            ref={detailDialog}
            tabIndex={-1}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-border bg-bg-surface p-6 shadow-xl outline-none"
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-detail-title"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{staticData.details.eyebrow}</p>
                <h2 id="plan-detail-title" className="mt-2 text-2xl font-black text-text-primary">
                  {detailState.plan?.name || staticData.details.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                aria-label={staticData.actions.close}
                className="rounded-xl border border-border px-3 py-2 text-sm text-text-secondary hover:bg-bg-secondary"
              >
                {staticData.actions.close}
              </button>
            </div>

            {detailState.loading && (
              <p className="py-10 text-center text-text-secondary" role="status">{staticData.details.loading}</p>
            )}
            {detailState.error && (
              <div className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4" role="alert">
                <p className="text-sm text-danger">{detailState.error}</p>
                <button
                  type="button"
                  onClick={() => openDetails(detailState.planId)}
                  className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse"
                >
                  {staticData.actions.retry}
                </button>
              </div>
            )}
            {detailState.plan && !detailState.loading && (
              <>
                <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                  {[
                    [staticData.fields.description, detailState.plan.description || staticData.noDescription],
                    [staticData.fields.price, formatPrice(detailState.plan.price, isArabic)],
                    [staticData.fields.duration, `${new Intl.NumberFormat(isArabic ? 'ar-SA' : 'en-US').format(detailState.plan.duration)} ${staticData.units[detailState.plan.durationUnit] || detailState.plan.durationUnit || ''}`],
                    [staticData.fields.type, detailState.plan.isFree === true ? staticData.types.free : staticData.types.paid],
                    [staticData.fields.status, detailState.plan.isActive === true ? staticData.status.active : staticData.status.inactive],
                    [staticData.fields.created, formatDate(detailState.plan.createdAt, isArabic)],
                    [staticData.fields.updated, formatDate(detailState.plan.updatedAt, isArabic)],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-bg-secondary p-3">
                      <dt className="text-xs text-text-muted">{label}</dt>
                      <dd className="mt-1 break-words whitespace-pre-wrap text-sm font-medium text-text-primary">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5">
                  <h3 className="font-bold text-text-primary">{staticData.fields.features}</h3>
                  {Array.isArray(detailState.plan.features) && detailState.plan.features.length > 0 ? (
                    <ul className="mt-2 space-y-2">
                      {detailState.plan.features.map((key) => (
                        <li key={key} className="rounded-xl bg-bg-secondary p-3">
                          <span className="font-semibold text-text-primary">{featureName(key)}</span>
                          {featureDescription(key) && (
                            <span className="mt-1 block text-sm text-text-secondary">{featureDescription(key)}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-text-muted">{staticData.noFeaturesAssigned}</p>}
                </div>
                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => openEdit(detailState.plan._id, true)}
                    disabled={Boolean(openingPlanId) || mutationLoading}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60"
                  >
                    <PencilLine size={15} />
                    {openingPlanId === detailState.plan._id ? staticData.actions.loading : staticData.actions.edit}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {formState && (
        <PlanForm
          key={`${formState.mode}-${formState.plan?._id || 'new'}`}
          staticData={staticData.form}
          mode={formState.mode}
          plan={formState.plan}
          features={localizedFeatures}
          featuresLoading={featuresLoading}
          featuresError={featuresError}
          onRetryFeatures={() => loadFeatures()}
          onCancel={() => setFormState(null)}
          onSubmit={submitForm}
        />
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
          <section
            ref={confirmationDialog}
            tabIndex={-1}
            className="w-full max-w-md rounded-[24px] border border-border bg-bg-surface p-6 shadow-xl outline-none"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="plan-confirm-title"
            aria-describedby={confirmAction.type === 'delete'
              ? 'plan-confirm-message plan-delete-conflict'
              : 'plan-confirm-message'}
          >
            <h2 id="plan-confirm-title" className="text-xl font-black text-text-primary">
              {confirmAction.type === 'delete'
                ? staticData.confirm.deleteTitle
                : confirmAction.nextIsActive
                  ? staticData.confirm.activateTitle
                  : staticData.confirm.deactivateTitle}
            </h2>
            <p id="plan-confirm-message" className="mt-3 text-sm leading-6 text-text-secondary">
              {confirmAction.type === 'delete'
                ? staticData.confirm.deleteMessage
                : confirmAction.nextIsActive
                  ? staticData.confirm.activateMessage
                  : staticData.confirm.deactivateMessage}
            </p>
            {confirmAction.type === 'delete' && (
              <p id="plan-delete-conflict" className="mt-3 rounded-lg bg-warning/10 p-3 text-sm text-warning">
                {staticData.confirm.deleteConflict}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={mutationLoading}
                className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text-secondary disabled:opacity-60"
              >
                {staticData.actions.cancel}
              </button>
              <button
                type="button"
                onClick={runConfirmedAction}
                disabled={mutationLoading}
                className={`rounded-full px-5 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-60 ${
                  confirmAction.type === 'delete' ? 'bg-danger' : 'bg-primary'
                }`}
              >
                {mutationLoading ? staticData.actions.processing : staticData.actions.confirm}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default Plans;
