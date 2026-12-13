import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import PageHeading from '../../components/ui/PageHeading.jsx';
import { createPatient, getPatient, listPatients, updatePatient } from '../../api/patients.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import PatientDialog from './PatientDialog.jsx';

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

const formatDate = (value, locale) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
};

function Patients({ staticData }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const { employeeSession } = useSelector((state) => state.auth);
  const locale = language === 'ar' ? 'ar-SA' : 'en-US';
  const canManageGuardianDocument = ['admin', 'supervisor'].includes(employeeSession?.role);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [gender, setGender] = useState('');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [featureUnavailable, setFeatureUnavailable] = useState(false);
  const featureUnavailableRef = useRef(featureUnavailable);
  const listController = useRef(null);
  const detailsController = useRef(null);

  const blockFeature = useCallback(() => {
    if (featureUnavailableRef.current) return;
    featureUnavailableRef.current = true;
    listController.current?.abort();
    detailsController.current?.abort();
    setFeatureUnavailable(true);
    setPatients([]);
    setLoading(false);
    setListError('');
    setDialog(null);
  }, []);

  const requestPatients = useCallback(async (filters) => {
    if (featureUnavailableRef.current) return;
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setPatients([]);
    setLoading(true);
    setListError('');

    try {
      const response = await listPatients(filters, { signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return;
      if (response?.success !== true || !Array.isArray(response.data?.patients)) {
        throw new Error('Invalid patient list response');
      }
      setPatients(response.data.patients);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          blockFeature();
        } else {
          setPatients([]);
          setListError(errorKeyFromStatus(error.response?.status));
        }
      }
    } finally {
      if (!controller.signal.aborted && !featureUnavailableRef.current) {
        setLoading(false);
      }
    }
  }, [blockFeature]);

  useEffect(() => {
    if (featureUnavailableRef.current) return undefined;
    const timer = window.setTimeout(() => {
      const filters = {
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(gender ? { gender } : {}),
      };
      void requestPatients(filters);
    }, search.trim() ? 300 : 0);

    return () => {
      window.clearTimeout(timer);
      listController.current?.abort();
    };
  }, [gender, refreshKey, requestPatients, search]);

  useEffect(() => () => {
    listController.current?.abort();
    detailsController.current?.abort();
  }, []);

  const setSearchFilter = (value) => {
    listController.current?.abort();
    setSearch(value);
    setPatients([]);
    setLoading(true);
    setListError('');
  };

  const setGenderFilter = (value) => {
    listController.current?.abort();
    setGender(value);
    setPatients([]);
    setLoading(true);
    setListError('');
  };

  const refreshPatients = () => {
    if (loading) return;
    if (featureUnavailableRef.current) {
      featureUnavailableRef.current = false;
      setFeatureUnavailable(false);
    }
    listController.current?.abort();
    setPatients([]);
    setLoading(true);
    setListError('');
    setRefreshKey((current) => current + 1);
  };

  const loadPatientDetails = async (patientId) => {
    if (featureUnavailableRef.current) return;
    detailsController.current?.abort();
    const controller = new AbortController();
    detailsController.current = controller;
    setDialog({
      mode: 'details',
      patientId,
      patient: null,
      loading: true,
      error: '',
    });

    try {
      const response = await getPatient(patientId, { signal: controller.signal });
      if (controller.signal.aborted || featureUnavailableRef.current) return;
      if (
        response?.success !== true ||
        response.data?.patient?._id !== patientId
      ) {
        throw new Error('Invalid patient details response');
      }
      setDialog((current) => current?.patientId === patientId
        ? { ...current, patient: response.data.patient, loading: false, error: '' }
        : current);
    } catch (error) {
      if (!controller.signal.aborted) {
        if (isEntitlementError(error)) {
          blockFeature();
        } else {
          setDialog((current) => current?.patientId === patientId
            ? {
                ...current,
                patient: null,
                loading: false,
                error: errorKeyFromStatus(error.response?.status),
              }
            : current);
        }
      }
    }
  };

  const retryDetails = () => {
    if (dialog?.patientId) void loadPatientDetails(dialog.patientId);
  };

  const savePatient = async (payload, mode, patientId) => {
    if (featureUnavailableRef.current) {
      throw new Error('Patient management is unavailable');
    }
    const response = mode === 'create'
      ? await createPatient(payload)
      : await updatePatient(patientId, payload);
    if (response?.success !== true || !response.data?.patient?._id) {
      throw new Error('Invalid patient save response');
    }
    return response.data.patient;
  };

  const onPatientSaved = (patient, mode) => {
    setDialog(mode === 'edit'
      ? {
          mode: 'details',
          patientId: patient._id,
          patient,
          loading: false,
          error: '',
        }
      : null);
    dispatch(showToast({
      message: mode === 'create' ? staticData.feedback.created : staticData.feedback.updated,
      severity: 'success',
    }));
    const filters = {
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(gender ? { gender } : {}),
    };
    void requestPatients(filters);
  };

  const hasActiveFilters = Boolean(search.trim() || gender);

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
              onClick={refreshPatients}
              disabled={loading}
              className="rounded-xl border border-border bg-bg-card px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
            >
              {staticData.refresh}
            </button>
            <button
              type="button"
              onClick={() => setDialog({ mode: 'create', patientId: null, patient: null })}
              disabled={loading || Boolean(listError) || featureUnavailable}
              className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:opacity-50"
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
          <section className="grid gap-4 rounded-2xl border border-border bg-bg-card p-5 md:grid-cols-[minmax(0,1fr)_220px]">
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.searchLabel}
              <input
                type="search"
                value={search}
                onChange={(event) => setSearchFilter(event.target.value)}
                placeholder={staticData.searchPlaceholder}
                maxLength={256}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm font-semibold text-text-secondary">
              {staticData.genderLabel}
              <select
                value={gender}
                onChange={(event) => setGenderFilter(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm font-normal text-text-primary outline-none focus:border-primary"
              >
                <option value="">{staticData.allGenders}</option>
                <option value="male">{staticData.genders.male}</option>
                <option value="female">{staticData.genders.female}</option>
              </select>
            </label>
          </section>

          {loading && (
            <p className="rounded-2xl border border-border bg-bg-card p-8 text-center text-sm text-text-secondary" role="status">
              {hasActiveFilters ? staticData.searching : staticData.loading}
            </p>
          )}
          {listError && !loading && (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
              <p className="text-sm text-danger">{staticData.errors[listError]}</p>
              <button
                type="button"
                onClick={refreshPatients}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
              >
                {staticData.refresh}
              </button>
            </div>
          )}
          {!loading && !listError && patients.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border bg-bg-card p-8 text-center text-sm text-text-secondary">
              {hasActiveFilters ? staticData.noResults : staticData.empty}
            </p>
          )}
          {!loading && !listError && patients.length > 0 && (
            <section className="grid gap-4 xl:grid-cols-2" aria-label={staticData.title}>
              {patients.map((patient) => (
                <article key={patient._id} className="rounded-2xl border border-border bg-bg-card p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-text-primary">{patient.name}</h2>
                      <p className="mt-1 break-all text-sm text-text-secondary">{patient.phone}</p>
                    </div>
                    {patient.gender && (
                      <span className="rounded-full bg-bg-hover px-3 py-1.5 text-xs font-semibold text-text-secondary">
                        {staticData.genders[patient.gender] || patient.gender}
                      </span>
                    )}
                  </div>
                  <dl className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                    {patient.email && (
                      <div className="min-w-0">
                        <dt className="text-xs text-text-muted">{staticData.fields.email}</dt>
                        <dd className="mt-1 break-all text-sm text-text-primary">{patient.email}</dd>
                      </div>
                    )}
                    {formatDate(patient.dateOfBirth, locale) && (
                      <div>
                        <dt className="text-xs text-text-muted">{staticData.fields.dateOfBirth}</dt>
                        <dd className="mt-1 text-sm text-text-primary">
                          {formatDate(patient.dateOfBirth, locale)}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="mt-4 flex justify-end border-t border-border pt-4">
                    <button
                      type="button"
                      onClick={() => void loadPatientDetails(patient._id)}
                      className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                    >
                      {staticData.detailsAction}
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {dialog && !featureUnavailable && (
        <PatientDialog
          key={`${dialog.mode}:${dialog.patientId || 'new'}`}
          mode={dialog.mode}
          patient={dialog.patient}
          loading={dialog.loading}
          loadError={dialog.error ? staticData.errors[dialog.error] : ''}
          onRetry={retryDetails}
          onClose={() => {
            detailsController.current?.abort();
            setDialog(null);
          }}
          onEdit={() => setDialog((current) => ({
            ...current,
            mode: 'edit',
            error: '',
          }))}
          onSave={savePatient}
          onSaved={onPatientSaved}
          onEntitlementDenied={blockFeature}
          canManageGuardianDocument={canManageGuardianDocument}
          messages={staticData}
          locale={locale}
        />
      )}
    </div>
  );
}

export default Patients;
