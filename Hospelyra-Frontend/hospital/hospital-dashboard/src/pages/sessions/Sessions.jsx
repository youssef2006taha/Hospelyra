import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useOutletContext } from 'react-router-dom';
import PageHeading from '../../components/ui/PageHeading.jsx';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { listPatients } from '../../api/patients.api.js';
import {
  cancelSession,
  completeSession,
  createSession,
  getSession,
  listAvailableDoctors,
  listSessions,
  rejectSession,
  updateSession,
} from '../../api/sessions.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import SessionDialog from './SessionDialog.jsx';

const entitlementCodes = new Set([
  'FEATURE_NOT_INCLUDED',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_INVALID_DATES',
  'SUBSCRIPTION_NOT_STARTED',
  'PLAN_INACTIVE',
]);

const isEntitlementError = (error) =>
  error.response?.status === 403 &&
  entitlementCodes.has(error.response?.data?.code);

const errorKeyFromStatus = (status) => {
  if (status === 400) return 'badRequest';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 409) return 'conflict';
  if (status >= 500) return 'server';
  return 'network';
};

const dateFilterToIso = (value, endOfDay = false) => {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date.toISOString();
};

const formatDate = (value, locale) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const sessionFilters = ({ status, type, serviceType, from, to }) => ({
  ...(status ? { status } : {}),
  ...(type ? { type } : {}),
  ...(serviceType ? { serviceType } : {}),
  ...(from ? { from: dateFilterToIso(from) } : {}),
  ...(to ? { to: dateFilterToIso(to, true) } : {}),
});

const uniquePatientsFromSessions = (sessions) => {
  const patientsById = new Map();
  sessions.forEach((session) => {
    const patient = session.patient;
    if (
      patient &&
      typeof patient === 'object' &&
      typeof patient._id === 'string' &&
      typeof patient.name === 'string'
    ) {
      patientsById.set(patient._id, {
        _id: patient._id,
        name: patient.name,
        phone: typeof patient.phone === 'string' ? patient.phone : '',
      });
    }
  });
  return Array.from(patientsById.values());
};

function Sessions({ staticData }) {
  const dispatch = useDispatch();
  const outletContext = useOutletContext();
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const { activeContext, employeeSession } = useSelector((state) => state.auth);
  const role = activeContext === 'employee' ? employeeSession?.role : null;
  const employeeId = employeeSession?._id;
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const isDoctor = role === 'doctor';
  const canAssignDoctor = ['admin', 'supervisor', 'receptionist'].includes(role);
  const isSupervisor = ['admin', 'supervisor'].includes(role);
  const canCheckDashboardFeatures = isSupervisor;
  const patientFeatureEnabled = canCheckDashboardFeatures
    ? outletContext.data?.featureAccess?.patientManagement === true
    : null;
  const [sessions, setSessions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [serviceTypeFilter, setServiceTypeFilter] = useState('');
  const [fromFilter, setFromFilter] = useState('');
  const [toFilter, setToFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [patientChoices, setPatientChoices] = useState([]);
  const [doctorPatientChoices, setDoctorPatientChoices] = useState([]);
  const [doctorChoices, setDoctorChoices] = useState([]);
  const [doctorPicker, setDoctorPicker] = useState({ status: 'idle', error: '' });
  const [patientPicker, setPatientPicker] = useState(() => {
    if (isSupervisor && patientFeatureEnabled !== true) {
      return { status: 'unavailable', error: '' };
    }
    return { status: 'idle', error: '' };
  });
  const [featureUnavailable, setFeatureUnavailable] = useState(false);
  const featureUnavailableRef = useRef(featureUnavailable);
  const listController = useRef(null);
  const detailsController = useRef(null);
  const patientController = useRef(null);
  const doctorController = useRef(null);
  const patientRequestBusy = useRef(false);
  const doctorRequestBusy = useRef(false);

  const blockSessionFeature = useCallback(() => {
    if (featureUnavailableRef.current) return;
    featureUnavailableRef.current = true;
    listController.current?.abort();
    detailsController.current?.abort();
    patientController.current?.abort();
    doctorController.current?.abort();
    setFeatureUnavailable(true);
    setSessions([]);
    setLoading(false);
    setListError('');
    setDialog(null);
  }, []);

  const requestSessions = useCallback(async (filters) => {
    if (featureUnavailableRef.current) return false;
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setSessions([]);
    setLoading(true);
    setListError('');

    try {
      const response = await listSessions(filters, { signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return false;
      if (response?.success !== true || !Array.isArray(response.data?.sessions)) {
        throw new Error('Invalid sessions response');
      }
      const nextSessions = response.data.sessions;
      setSessions(nextSessions);
      if (
        isDoctor &&
        Object.keys(filters).length === 0
      ) {
        setDoctorPatientChoices(uniquePatientsFromSessions(nextSessions));
      }
      return true;
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          blockSessionFeature();
        } else {
          setSessions([]);
          setListError(errorKeyFromStatus(error.response?.status));
        }
      }
      return false;
    } finally {
      if (!controller.signal.aborted && !featureUnavailableRef.current) {
        setLoading(false);
      }
    }
  }, [blockSessionFeature, isDoctor]);

  useEffect(() => {
    if (featureUnavailableRef.current) return undefined;
    const filters = sessionFilters({
      status: statusFilter,
      type: typeFilter,
      serviceType: serviceTypeFilter,
      from: fromFilter,
      to: toFilter,
    });
    const invalidRange = fromFilter && toFilter && fromFilter > toFilter;
    if (invalidRange) return undefined;

    const timer = window.setTimeout(() => {
      void requestSessions(filters);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      listController.current?.abort();
    };
  }, [
    fromFilter,
    requestSessions,
    serviceTypeFilter,
    statusFilter,
    toFilter,
    typeFilter,
  ]);

  useEffect(() => () => {
    listController.current?.abort();
    detailsController.current?.abort();
    patientController.current?.abort();
    doctorController.current?.abort();
  }, []);

  const currentFilters = () => sessionFilters({
    status: statusFilter,
    type: typeFilter,
    serviceType: serviceTypeFilter,
    from: fromFilter,
    to: toFilter,
  });

  const loadSessionDetails = async (sessionId) => {
    if (featureUnavailableRef.current) return;
    detailsController.current?.abort();
    const controller = new AbortController();
    detailsController.current = controller;
    setDialog({
      mode: 'details',
      sessionId,
      session: null,
      loading: true,
      error: '',
    });

    try {
      const response = await getSession(sessionId, { signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return;
      if (
        response?.success !== true ||
        response.data?.session?._id !== sessionId
      ) {
        throw new Error('Invalid session details response');
      }
      setDialog((current) => current?.sessionId === sessionId
        ? { ...current, session: response.data.session, loading: false, error: '' }
        : current);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          blockSessionFeature();
        } else {
          setDialog((current) => current?.sessionId === sessionId
            ? {
                ...current,
                session: null,
                loading: false,
                error: errorKeyFromStatus(error.response?.status),
              }
            : current);
        }
      }
    }
  };

  const loadPatientChoices = async () => {
    if (isDoctor) {
      setPatientChoices(doctorPatientChoices);
      setPatientPicker({ status: 'ready', error: '' });
      return;
    }
    if (patientRequestBusy.current || featureUnavailableRef.current) return;
    if (isSupervisor && patientFeatureEnabled !== true) {
      setPatientPicker({ status: 'unavailable', error: '' });
      return;
    }
    patientController.current?.abort();
    const controller = new AbortController();
    patientController.current = controller;
    patientRequestBusy.current = true;
    setPatientPicker({ status: 'loading', error: '' });
    try {
      const response = await listPatients({}, { signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return;
      if (response?.success !== true || !Array.isArray(response.data?.patients)) {
        throw new Error('Invalid patient list response');
      }
      const choices = response.data.patients
        .filter((patient) => (
          typeof patient._id === 'string' &&
          typeof patient.name === 'string'
        ))
        .map((patient) => ({
          _id: patient._id,
          name: patient.name,
          phone: typeof patient.phone === 'string' ? patient.phone : '',
        }));
      setPatientChoices(choices);
      setPatientPicker({ status: 'ready', error: '' });
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          setPatientPicker({
            status: 'unavailable',
            error: staticData.picker.unavailable,
          });
        } else {
          setPatientPicker({
            status: 'error',
            error: staticData.errors[errorKeyFromStatus(error.response?.status)],
          });
        }
      }
    } finally {
      if (patientController.current === controller) {
        patientRequestBusy.current = false;
      }
    }
  };

  const loadDoctorChoices = async () => {
    if (!canAssignDoctor || doctorRequestBusy.current || featureUnavailableRef.current) return;
    doctorController.current?.abort();
    const controller = new AbortController();
    doctorController.current = controller;
    doctorRequestBusy.current = true;
    setDoctorPicker({ status: 'loading', error: '' });
    try {
      const response = await listAvailableDoctors({ signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return;
      if (response?.success !== true || !Array.isArray(response.data?.doctors)) {
        throw new Error('Invalid doctor list response');
      }
      const choices = response.data.doctors
        .filter((doctor) => (
          typeof doctor._id === 'string' &&
          typeof doctor.name === 'string'
        ))
        .map(({ _id, name }) => ({ _id, name }));
      setDoctorChoices(choices);
      setDoctorPicker({ status: 'ready', error: '' });
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          blockSessionFeature();
        } else {
          setDoctorPicker({
            status: 'error',
            error: staticData.errors[errorKeyFromStatus(error.response?.status)],
          });
        }
      }
    } finally {
      if (doctorController.current === controller) {
        doctorRequestBusy.current = false;
      }
    }
  };

  const openCreateDialog = () => {
    if (featureUnavailableRef.current) return;
    if (isDoctor) {
      setPatientChoices(doctorPatientChoices);
      setPatientPicker({ status: 'ready', error: '' });
      setDialog({ mode: 'create', sessionId: null, session: null });
      return;
    }

    setDialog({ mode: 'create', sessionId: null, session: null });
    if (!['ready', 'error'].includes(doctorPicker.status)) {
      void loadDoctorChoices();
    }
    if (
      isSupervisor &&
      patientFeatureEnabled !== true
    ) {
      setPatientPicker({ status: 'unavailable', error: '' });
      return;
    }
    if (!['ready', 'unavailable'].includes(patientPicker.status)) {
      void loadPatientChoices();
    }
  };

  const saveSession = async (payload, mode, sessionId) => {
    if (featureUnavailableRef.current) {
      throw new Error('Session management is unavailable');
    }
    const response = mode === 'create'
      ? await createSession(payload)
      : await updateSession(sessionId, payload);
    if (response?.success !== true || !response.data?.session?._id) {
      throw new Error('Invalid session save response');
    }
    return response.data.session;
  };

  const onSessionSaved = async (session, mode) => {
    if (mode === 'create') {
      setDialog(null);
      dispatch(showToast({ message: staticData.feedback.created, severity: 'success' }));
      await requestSessions(currentFilters());
    } else {
      setDialog((current) => current
        ? {
            ...current,
            mode: 'details',
            session,
            loading: true,
            error: '',
          }
        : current);
      dispatch(showToast({ message: staticData.feedback.updated, severity: 'success' }));
      await requestSessions(currentFilters());
      if (!featureUnavailableRef.current) {
        await loadSessionDetails(session._id);
      }
    }
  };

  const confirmSessionAction = async (action, sessionId) => {
    if (featureUnavailableRef.current) {
      throw new Error('Session management is unavailable');
    }
    let response;
    if (action === 'reject') response = await rejectSession(sessionId);
    else if (action === 'complete') response = await completeSession(sessionId);
    else if (action === 'cancel') response = await cancelSession(sessionId);
    else throw new Error('Unsupported session action');

    if (response?.success !== true || response.data?.session?._id !== sessionId) {
      throw new Error('Invalid session action response');
    }
    const successMessage = {
      reject: staticData.feedback.rejected,
      complete: staticData.feedback.completed,
      cancel: staticData.feedback.cancelled,
    }[action];
    dispatch(showToast({ message: successMessage, severity: 'success' }));
    await requestSessions(currentFilters());
    if (!featureUnavailableRef.current) {
      await loadSessionDetails(sessionId);
    }
  };

  const beginAction = (action) => {
    setDialog((current) => current
      ? { ...current, mode: 'confirm', action }
      : current);
  };

  const retryDetails = () => {
    if (dialog?.sessionId) void loadSessionDetails(dialog.sessionId);
  };

  const refreshSessions = () => {
    if (invalidDateRange || loading) return;
    featureUnavailableRef.current = false;
    setFeatureUnavailable(false);
    void requestSessions(currentFilters());
  };

  const updateFilter = (setter, value, nextFrom = fromFilter, nextTo = toFilter) => {
    listController.current?.abort();
    setSessions([]);
    setListError('');
    setLoading(!(nextFrom && nextTo && nextFrom > nextTo));
    setter(value);
  };

  const invalidDateRange = Boolean(fromFilter && toFilter && fromFilter > toFilter);
  const hasActiveFilters = Boolean(
    statusFilter || typeFilter || serviceTypeFilter || fromFilter || toFilter,
  );
  const patientFeatureUnavailable = patientPicker.status === 'unavailable' ||
    (isSupervisor && patientFeatureEnabled !== true);
  const createDisabled = loading || Boolean(listError) || featureUnavailable ||
    (isDoctor && (loading || doctorPatientChoices.length === 0)) ||
    (!isDoctor && patientFeatureUnavailable);

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
        action={(
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={refreshSessions}
              disabled={loading || invalidDateRange}
              className="rounded-xl border border-border bg-bg-card px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
            >
              {staticData.refresh}
            </button>
            <button
              type="button"
              onClick={openCreateDialog}
              disabled={createDisabled}
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {staticData.create}
            </button>
          </div>
        )}
      />

      {featureUnavailable ? (
        <section className="rounded-2xl border border-border bg-bg-card p-6" role="status">
          <h2 className="text-xl font-bold text-text-primary">{staticData.featureUnavailable}</h2>
        </section>
      ) : (
        <>
          {isDoctor && doctorPatientChoices.length === 0 && !loading && (
            <p className="rounded-xl border border-border bg-bg-card p-4 text-sm leading-6 text-text-secondary" role="status">
              {staticData.dialog.doctorNoPatients}
            </p>
          )}
          {isSupervisor && patientFeatureEnabled !== true && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-card p-4">
              <p className="text-sm leading-6 text-text-secondary" role="status">
                {staticData.dialog.patientFeatureUnavailable}
              </p>
              <button
                type="button"
                onClick={outletContext.retry}
                disabled={outletContext.loading}
                className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
              >
                {staticData.refresh}
              </button>
            </div>
          )}
          {role === 'receptionist' && patientFeatureUnavailable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-bg-card p-4">
              <p className="text-sm leading-6 text-text-secondary" role="status">
                {staticData.picker.unavailable}
              </p>
              <button
                type="button"
                onClick={() => void loadPatientChoices()}
                disabled={patientPicker.status === 'loading'}
                className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
              >
                {staticData.picker.retry}
              </button>
            </div>
          )}

          <section className="grid gap-4 rounded-2xl border border-border bg-bg-card p-5 md:grid-cols-2 xl:grid-cols-5">
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.filters.status}
              <select
                value={statusFilter}
                onChange={(event) => updateFilter(setStatusFilter, event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              >
                <option value="">{staticData.filters.allStatuses}</option>
                {Object.entries(staticData.statuses).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.filters.type}
              <select
                value={typeFilter}
                onChange={(event) => updateFilter(setTypeFilter, event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              >
                <option value="">{staticData.filters.allTypes}</option>
                {Object.entries(staticData.types).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.filters.serviceType}
              <select
                value={serviceTypeFilter}
                onChange={(event) => updateFilter(setServiceTypeFilter, event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              >
                <option value="">{staticData.filters.allServiceTypes}</option>
                {Object.entries(staticData.serviceTypes).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.filters.from}
              <input
                type="date"
                value={fromFilter}
                onChange={(event) => updateFilter(
                  setFromFilter,
                  event.target.value,
                  event.target.value,
                  toFilter,
                )}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.filters.to}
              <input
                type="date"
                value={toFilter}
                onChange={(event) => updateFilter(
                  setToFilter,
                  event.target.value,
                  fromFilter,
                  event.target.value,
                )}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              />
            </label>
          </section>

          {invalidDateRange && (
            <p className="text-sm text-danger" role="alert">{staticData.filters.invalidRange}</p>
          )}
          {loading && (
            <p className="rounded-2xl border border-border bg-bg-card p-8 text-center text-sm text-text-secondary" role="status">
              {staticData.loading}
            </p>
          )}
          {listError && !loading && (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
              <p className="text-sm text-danger">{staticData.errors[listError]}</p>
              <button
                type="button"
                onClick={() => {
                  if (!invalidDateRange) void requestSessions(currentFilters());
                }}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
              >
                {staticData.refresh}
              </button>
            </div>
          )}
          {!loading && !listError && !invalidDateRange && sessions.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-bg-card p-8 text-center text-sm text-text-secondary">
              {hasActiveFilters ? staticData.noResults : staticData.empty}
            </p>
          )}
          {!loading && !listError && sessions.length > 0 && (
            <section className="grid gap-4 xl:grid-cols-2" aria-label={staticData.title}>
              {sessions.map((session) => (
                <article key={session._id} className="rounded-2xl border border-border bg-bg-card p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-text-primary">
                        {session.patient?.name || '—'}
                      </h2>
                      {session.doctor?.name && (
                        <p className="mt-1 text-sm text-text-secondary">
                          {staticData.fields.doctor}: {session.doctor.name}
                        </p>
                      )}
                      <p className="mt-1 text-sm text-text-secondary">
                        {formatDate(session.date, locale) || '—'}
                      </p>
                    </div>
                    <StatusBadge
                      status={{
                        key: session.status,
                        label: staticData.statuses[session.status] || session.status,
                      }}
                    />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4 text-xs text-text-secondary">
                    {session.type && (
                      <span className="rounded-full bg-bg-hover px-3 py-1.5">
                        {staticData.types[session.type] || session.type}
                      </span>
                    )}
                    {session.serviceType && (
                      <span className="rounded-full bg-bg-hover px-3 py-1.5">
                        {staticData.serviceTypes[session.serviceType] || session.serviceType}
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex justify-end border-t border-border pt-4">
                    <button
                      type="button"
                      onClick={() => void loadSessionDetails(session._id)}
                      className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                    >
                      {staticData.actions.details}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {dialog && !featureUnavailable && (
        <SessionDialog
          key={`${dialog.mode}:${dialog.sessionId || 'new'}`}
          mode={dialog.mode}
          session={dialog.session}
          loading={dialog.loading}
          loadError={dialog.error ? staticData.errors[dialog.error] : ''}
          action={dialog.action}
          role={role}
          employeeId={employeeId}
          patientChoices={patientChoices}
          doctorChoices={doctorChoices}
          doctorPickerState={doctorPicker.status}
          doctorPickerError={doctorPicker.error}
          patientPickerState={patientPicker.status}
          patientPickerError={patientPicker.error}
          onRetryPatients={() => void loadPatientChoices()}
          onRetryDoctors={() => void loadDoctorChoices()}
          onRetry={retryDetails}
          onClose={() => {
            detailsController.current?.abort();
            patientController.current?.abort();
            doctorController.current?.abort();
            doctorController.current = null;
            doctorRequestBusy.current = false;
            setDoctorPicker((current) => (
              current.status === 'loading'
                ? { status: 'idle', error: '' }
                : current
            ));
            setDialog(null);
          }}
          onEdit={() => setDialog((current) => ({
            ...current,
            mode: 'edit',
            error: '',
          }))}
          onAction={beginAction}
          onSave={saveSession}
          onSaved={onSessionSaved}
          onConfirmAction={confirmSessionAction}
          onEntitlementDenied={blockSessionFeature}
          messages={staticData}
          locale={locale}
        />
      )}
    </div>
  );
}

export default Sessions;
