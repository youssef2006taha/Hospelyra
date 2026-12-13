import { useRef, useState } from 'react';
import AccessibleDialog from '../../components/ui/AccessibleDialog.jsx';

const sessionTypes = ['online', 'offline'];
const serviceTypes = ['consultation', 'treatment', 'followUp'];
const doctorAssignmentRoles = ['admin', 'supervisor', 'receptionist'];
const editableFields = [
  'date',
  'type',
  'serviceType',
  'meetingLink',
  'notes',
  'medicalNotes',
];
const entitlementCodes = new Set([
  'FEATURE_NOT_INCLUDED',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_INVALID_DATES',
  'SUBSCRIPTION_NOT_STARTED',
  'PLAN_INACTIVE',
]);

const relationId = (relation) => (
  relation && typeof relation === 'object' ? relation._id : relation
);

const dateTimeLocalValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const getInitialValues = (session) => ({
  patientId: typeof session?.patient === 'object' ? session.patient?._id || '' : '',
  doctorId: '',
  date: dateTimeLocalValue(session?.date),
  type: session?.type || '',
  serviceType: session?.serviceType || 'consultation',
  meetingLink: session?.meetingLink || '',
  notes: session?.notes || '',
  medicalNotes: session?.medicalNotes || '',
});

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
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const getSafeMeetingUrl = (value) => {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

const validateMeetingLink = (value) => {
  if (!value.trim()) return true;
  try {
    return Boolean(new URL(value.trim()).protocol);
  } catch {
    return false;
  }
};

function SessionDialog({
  mode,
  session,
  loading,
  loadError,
  action,
  role,
  employeeId,
  patientChoices,
  doctorChoices,
  doctorPickerState,
  doctorPickerError,
  patientPickerState,
  patientPickerError,
  onRetryPatients,
  onRetryDoctors,
  onRetry,
  onClose,
  onEdit,
  onAction,
  onSave,
  onSaved,
  onConfirmAction,
  onEntitlementDenied,
  messages,
  locale,
}) {
  const [values, setValues] = useState(() => getInitialValues(session));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const savingRef = useRef(false);
  const actionBusyRef = useRef(false);
  const isCreate = mode === 'create';
  const isEdit = mode === 'edit';
  const canAssignDoctor = doctorAssignmentRoles.includes(role);
  const title = isCreate
    ? messages.dialog.createTitle
    : isEdit
      ? messages.dialog.editTitle
      : messages.dialog.detailsTitle;

  const validate = () => {
    const errors = {};
    if (isCreate && !values.patientId) {
      errors.patientId = messages.validation.requiredPatient;
    }
    if (isCreate && canAssignDoctor && !values.doctorId) {
      errors.doctorId = messages.validation.requiredDoctor;
    }
    if (
      values.date &&
      Number.isNaN(new Date(values.date).getTime())
    ) {
      errors.date = messages.validation.invalidDate;
    }
    if (isEdit && session.date && !values.date) {
      errors.date = messages.validation.cannotClearDate;
    }
    if (values.type && !sessionTypes.includes(values.type)) {
      errors.type = messages.validation.invalidType;
    }
    if (isEdit && session.type && !values.type) {
      errors.type = messages.validation.cannotClearType;
    }
    if (!serviceTypes.includes(values.serviceType)) {
      errors.serviceType = messages.validation.invalidServiceType;
    }
    if (!validateMeetingLink(values.meetingLink)) {
      errors.meetingLink = messages.validation.invalidMeetingLink;
    }
    if (values.notes.length > 5000) {
      errors.notes = messages.validation.notesMax;
    }
    if (values.medicalNotes.length > 20000) {
      errors.medicalNotes = messages.validation.medicalNotesMax;
    }
    return errors;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    setFormError('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFormError(messages.validation.invalidValue);
      return;
    }

    const date = values.date ? new Date(values.date).toISOString() : '';
    let payload;
    if (isCreate) {
      payload = {
        patientId: values.patientId,
        ...(role === 'doctor'
          ? { doctorId: employeeId }
          : canAssignDoctor
            ? { doctorId: values.doctorId }
            : {}),
        ...(date ? { date } : {}),
        ...(values.type ? { type: values.type } : {}),
        serviceType: values.serviceType,
        ...(values.meetingLink.trim() ? { meetingLink: values.meetingLink.trim() } : {}),
        ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
        ...(values.medicalNotes.trim() ? { medicalNotes: values.medicalNotes.trim() } : {}),
      };
    } else {
      const initialValues = getInitialValues(session);
      const nextValues = {
        date: values.date,
        type: values.type,
        serviceType: values.serviceType,
        meetingLink: values.meetingLink.trim(),
        notes: values.notes.trim(),
        medicalNotes: values.medicalNotes.trim(),
      };
      payload = Object.fromEntries(
        editableFields
          .filter((field) => nextValues[field] !== initialValues[field])
          .map((field) => [
            field,
            field === 'date' ? date : nextValues[field],
          ]),
      );
      if (Object.keys(payload).length === 0) {
        setFormError(messages.dialog.noChanges);
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setFieldErrors({});
    setFormError('');
    try {
      const savedSession = await onSave(payload, mode, session?._id);
      savingRef.current = false;
      setSaving(false);
      onSaved(savedSession, mode);
    } catch (error) {
      if (
        error.response?.status === 403 &&
        entitlementCodes.has(error.response?.data?.code)
      ) {
        savingRef.current = false;
        onEntitlementDenied();
        return;
      }
      const status = error.response?.status;
      const mappedErrors = {};
      if (Array.isArray(error.response?.data?.errors)) {
        error.response.data.errors.forEach(({ field }) => {
          if (!['patientId', 'doctorId', ...editableFields].includes(field)) return;
          mappedErrors[field] = field === 'patientId'
            ? messages.validation.requiredPatient
            : field === 'doctorId'
              ? messages.validation.requiredDoctor
              : field === 'date'
                ? messages.validation.invalidDate
                : field === 'type'
                  ? messages.validation.invalidType
                  : field === 'serviceType'
                    ? messages.validation.invalidServiceType
                    : field === 'meetingLink'
                      ? messages.validation.invalidMeetingLink
                      : field === 'notes'
                        ? messages.validation.notesMax
                        : messages.validation.medicalNotesMax;
        });
      }
      setFieldErrors(mappedErrors);
      const missingDoctor = error.response?.data?.message
        === 'Active doctor not found in this hospital';
      setFormError(
        status === 404 && isCreate
          ? missingDoctor
            ? messages.errors.doctorNotFound
            : messages.errors.patientNotFound
          : messages.errors[errorKeyFromStatus(status)],
      );
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmAction = async () => {
    if (actionBusyRef.current || !session) return;
    actionBusyRef.current = true;
    setActionBusy(true);
    setActionError('');
    try {
      await onConfirmAction(action, session._id);
    } catch (error) {
      if (
        error.response?.status === 403 &&
        entitlementCodes.has(error.response?.data?.code)
      ) {
        onEntitlementDenied();
      } else {
        setActionError(messages.errors[errorKeyFromStatus(error.response?.status)]);
      }
    } finally {
      actionBusyRef.current = false;
      setActionBusy(false);
    }
  };

  const isSupervisor = ['admin', 'supervisor'].includes(role);
  const isAssignedDoctor = role === 'doctor' &&
    Boolean(employeeId && relationId(session?.doctor)) &&
    String(relationId(session?.doctor)) === String(employeeId);
  const isCreator = Boolean(employeeId && relationId(session?.createdBy)) &&
    String(relationId(session?.createdBy)) === String(employeeId);
  const canCancel = isSupervisor ||
    (role === 'receptionist' && isCreator) ||
    (role === 'doctor' && (isAssignedDoctor || isCreator));
  const canComplete = isSupervisor || isAssignedDoctor;
  const hasMedicalNotes = role !== 'receptionist' &&
    session &&
    Object.hasOwn(session, 'medicalNotes');
  const safeMeetingUrl = getSafeMeetingUrl(session?.meetingLink);

  return (
    <AccessibleDialog
      labelledBy="session-dialog-title"
      onClose={saving || actionBusy ? () => {} : onClose}
    >
      <div className="p-5 sm:p-7" dir={locale.startsWith('ar') ? 'rtl' : 'ltr'}>
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              {messages.eyebrow}
            </p>
            <h2 id="session-dialog-title" className="mt-2 text-xl font-black text-text-primary">
              {mode === 'confirm'
                ? messages.confirmation[`${action}Title`]
                : title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={messages.dialog.close}
            onClick={onClose}
            disabled={saving || actionBusy}
            className="rounded-lg border border-border p-2 text-text-secondary hover:bg-bg-hover disabled:opacity-50"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        {mode === 'details' ? (
          loading ? (
            <p className="py-10 text-center text-sm text-text-secondary" role="status">
              {messages.dialog.loading}
            </p>
          ) : loadError ? (
            <div className="py-8 text-center" role="alert">
              <p className="text-sm text-danger">{loadError}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
              >
                {messages.dialog.retry}
              </button>
            </div>
          ) : session ? (
            <>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  [messages.fields.patient, session.patient?.name],
                  [messages.fields.doctor, session.doctor?.name],
                  [messages.fields.date, formatDate(session.date, locale)],
                  [messages.fields.type, messages.types[session.type]],
                  [messages.fields.serviceType, messages.serviceTypes[session.serviceType]],
                  [messages.fields.status, messages.statuses[session.status]],
                  [messages.fields.createdBy, session.createdBy?.name],
                  [messages.fields.reviewedBy, session.reviewedBy?.name],
                ].filter(([, value]) => value).map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-text-muted">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-text-primary">{value}</dd>
                  </div>
                ))}
                {session.meetingLink && (
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-xs text-text-muted">{messages.fields.meetingLink}</dt>
                    <dd className="mt-1 break-all text-sm text-primary">
                      {safeMeetingUrl ? (
                        <a href={safeMeetingUrl} target="_blank" rel="noreferrer">
                          {session.meetingLink}
                        </a>
                      ) : session.meetingLink}
                    </dd>
                  </div>
                )}
              </dl>
              {typeof session.notes === 'string' && session.notes && (
                <section className="mt-5 border-t border-border pt-4">
                  <h3 className="text-sm font-bold text-text-primary">{messages.fields.notes}</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-secondary">
                    {session.notes}
                  </p>
                </section>
              )}
              {hasMedicalNotes && (
                <section className="mt-5 border-t border-border pt-4">
                  <h3 className="text-sm font-bold text-text-primary">{messages.fields.medicalNotes}</h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-text-secondary">
                    {session.medicalNotes || '—'}
                  </p>
                </section>
              )}
              <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                >
                  {messages.dialog.close}
                </button>
                {session.status === 'requested' && (
                  <button
                    type="button"
                    onClick={onEdit}
                    className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                  >
                    {messages.actions.edit}
                  </button>
                )}
                {isSupervisor && session.status === 'requested' && (
                  <>
                    <div className="basis-full text-end text-xs leading-5 text-text-muted">
                      {messages.approvalUnavailable.explanation}
                    </div>
                    <button
                      type="button"
                      disabled
                      title={messages.approvalUnavailable.explanation}
                      className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-muted disabled:cursor-not-allowed"
                    >
                      {messages.approvalUnavailable.button}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAction('reject')}
                      className="rounded-xl border border-danger/30 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/5"
                    >
                      {messages.actions.reject}
                    </button>
                  </>
                )}
                {canComplete && session.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => onAction('complete')}
                    className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover"
                  >
                    {messages.actions.complete}
                  </button>
                )}
                {canCancel && ['requested', 'approved'].includes(session.status) && (
                  <button
                    type="button"
                    onClick={() => onAction('cancel')}
                    className="rounded-xl border border-danger/30 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/5"
                  >
                    {messages.actions.cancel}
                  </button>
                )}
              </div>
            </>
          ) : null
        ) : mode === 'confirm' ? (
          <div className="pt-5">
            <p className="text-sm leading-6 text-text-secondary">
              {messages.confirmation[`${action}Message`]}
            </p>
            {actionError && (
              <p className="mt-3 text-sm text-danger" role="alert">{actionError}</p>
            )}
            <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={actionBusy}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary disabled:opacity-50"
              >
                {messages.confirmation.cancel}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAction()}
                disabled={actionBusy}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse disabled:opacity-50"
              >
                {actionBusy ? messages.confirmation.working : messages.confirmation.confirm}
              </button>
            </div>
          </div>
        ) : (
          <form className="mt-5 space-y-4" noValidate onSubmit={handleSave}>
            {isCreate && (
              <div>
                <label htmlFor="session-patient" className="block text-sm font-medium text-text-secondary">
                  {messages.fields.patient}
                  <select
                    id="session-patient"
                    name="patientId"
                    value={values.patientId}
                    onChange={handleChange}
                    disabled={patientPickerState !== 'ready' || saving}
                    aria-invalid={Boolean(fieldErrors.patientId)}
                    aria-describedby={`session-patient-help${fieldErrors.patientId ? ' session-patient-error' : ''}`}
                    className={`mt-1.5 w-full rounded-xl border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
                      fieldErrors.patientId ? 'border-danger' : 'border-border'
                    }`}
                  >
                    <option value="">{messages.dialog.selectPatient}</option>
                    {patientChoices.map((patient) => (
                      <option key={patient._id} value={patient._id}>
                        {patient.name}{patient.phone ? ` — ${patient.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <p id="session-patient-help" className="mt-2 text-xs leading-5 text-text-muted">
                  {role === 'doctor' ? messages.dialog.doctorPatientSource : ''}
                </p>
                {patientPickerState === 'loading' && (
                  <p className="mt-2 text-sm text-text-secondary" role="status">
                    {messages.picker.loading}
                  </p>
                )}
                {patientPickerState === 'error' && (
                  <div className="mt-2" role="alert">
                    <p className="text-sm text-danger">{patientPickerError}</p>
                    <button
                      type="button"
                      onClick={onRetryPatients}
                      className="mt-2 text-sm font-semibold text-primary hover:underline"
                    >
                      {messages.picker.retry}
                    </button>
                  </div>
                )}
                {patientPickerState === 'unavailable' && (
                  <div className="mt-2" role="status">
                    <p className="text-sm text-text-secondary">
                      {patientPickerError || messages.dialog.patientFeatureUnavailable}
                    </p>
                    {role === 'receptionist' && (
                      <button
                        type="button"
                        onClick={onRetryPatients}
                        className="mt-2 text-sm font-semibold text-primary hover:underline"
                      >
                        {messages.picker.retry}
                      </button>
                    )}
                  </div>
                )}
                {patientPickerState === 'ready' && patientChoices.length === 0 && (
                  <p className="mt-2 text-sm text-text-secondary" role="status">
                    {role === 'doctor'
                      ? messages.dialog.doctorNoPatients
                      : messages.dialog.noPatients}
                  </p>
                )}
                {fieldErrors.patientId && (
                  <p id="session-patient-error" className="mt-1 text-xs text-danger">
                    {fieldErrors.patientId}
                  </p>
                )}
              </div>
            )}

            {isCreate && canAssignDoctor && (
              <div>
                <label htmlFor="session-doctor" className="block text-sm font-medium text-text-secondary">
                  {messages.fields.doctor}
                  <select
                    id="session-doctor"
                    name="doctorId"
                    value={values.doctorId}
                    onChange={handleChange}
                    disabled={doctorPickerState !== 'ready' || saving}
                    aria-invalid={Boolean(fieldErrors.doctorId)}
                    aria-describedby={`session-doctor-help${fieldErrors.doctorId ? ' session-doctor-error' : ''}`}
                    className={`mt-1.5 w-full rounded-xl border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
                      fieldErrors.doctorId ? 'border-danger' : 'border-border'
                    }`}
                  >
                    <option value="">{messages.dialog.selectDoctor}</option>
                    {doctorChoices.map((doctor) => (
                      <option key={doctor._id} value={doctor._id}>{doctor.name}</option>
                    ))}
                  </select>
                </label>
                <p id="session-doctor-help" className="mt-2 text-xs leading-5 text-text-muted">
                  {messages.dialog.activeDoctorSource}
                </p>
                {doctorPickerState === 'loading' && (
                  <p className="mt-2 text-sm text-text-secondary" role="status">
                    {messages.doctorPicker.loading}
                  </p>
                )}
                {doctorPickerState === 'error' && (
                  <div className="mt-2" role="alert">
                    <p className="text-sm text-danger">{doctorPickerError}</p>
                    <button
                      type="button"
                      onClick={onRetryDoctors}
                      className="mt-2 text-sm font-semibold text-primary hover:underline"
                    >
                      {messages.doctorPicker.retry}
                    </button>
                  </div>
                )}
                {doctorPickerState === 'ready' && doctorChoices.length === 0 && (
                  <p className="mt-2 text-sm text-text-secondary" role="status">
                    {messages.doctorPicker.empty}
                  </p>
                )}
                {fieldErrors.doctorId && (
                  <p id="session-doctor-error" className="mt-1 text-xs text-danger">
                    {fieldErrors.doctorId}
                  </p>
                )}
              </div>
            )}

            {[
              'date',
              'type',
              'serviceType',
              'meetingLink',
              'notes',
              ...(role === 'receptionist' ? [] : ['medicalNotes']),
            ].map((field) => {
              const isSelect = ['type', 'serviceType'].includes(field);
              const isTextArea = ['notes', 'medicalNotes'].includes(field);
              const fieldId = `session-${field}`;
              const className = `mt-1.5 w-full rounded-xl border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
                fieldErrors[field] ? 'border-danger' : 'border-border'
              }`;
              return (
                <label key={field} htmlFor={fieldId} className="block text-sm font-medium text-text-secondary">
                  {messages.fields[field]}
                  {isSelect ? (
                    <select
                      id={fieldId}
                      name={field}
                      value={values[field]}
                      onChange={handleChange}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={className}
                    >
                      {field === 'type' && (
                        <option value="">{messages.dialog.notSpecified}</option>
                      )}
                      {(field === 'type' ? sessionTypes : serviceTypes).map((value) => (
                        <option key={value} value={value}>
                          {(field === 'type' ? messages.types : messages.serviceTypes)[value]}
                        </option>
                      ))}
                    </select>
                  ) : isTextArea ? (
                    <textarea
                      id={fieldId}
                      name={field}
                      value={values[field]}
                      onChange={handleChange}
                      rows={field === 'medicalNotes' ? 5 : 3}
                      maxLength={field === 'medicalNotes' ? 20000 : 5000}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={className}
                    />
                  ) : (
                    <input
                      id={fieldId}
                      name={field}
                      type={field === 'date' ? 'datetime-local' : 'url'}
                      value={values[field]}
                      onChange={handleChange}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={className}
                    />
                  )}
                  {fieldErrors[field] && (
                    <span id={`${fieldId}-error`} className="mt-1 block text-xs text-danger">
                      {fieldErrors[field]}
                    </span>
                  )}
                </label>
              );
            })}
            {formError && <p className="text-sm text-danger" role="alert">{formError}</p>}
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:opacity-50"
              >
                {messages.dialog.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  (isCreate && (
                    patientPickerState !== 'ready' ||
                    patientChoices.length === 0 ||
                    (canAssignDoctor && (
                      doctorPickerState !== 'ready' ||
                      doctorChoices.length === 0
                    ))
                  ))
                }
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? messages.dialog.saving
                  : isCreate
                    ? messages.dialog.createSubmit
                    : messages.dialog.save}
              </button>
            </div>
          </form>
        )}
      </div>
    </AccessibleDialog>
  );
}

export default SessionDialog;
