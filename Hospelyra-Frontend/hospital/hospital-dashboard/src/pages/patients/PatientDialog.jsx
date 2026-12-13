import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import AccessibleDialog from '../../components/ui/AccessibleDialog.jsx';
import { getPatientGuardianIdentity, uploadPatientGuardianIdentity } from '../../api/documents.api.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';

const editableFields = [
  'name',
  'phone',
  'email',
  'dateOfBirth',
  'gender',
  'address',
  'guardianName',
  'guardianPhone',
  'guardianRelationship',
];

const entitlementCodes = new Set([
  'FEATURE_NOT_INCLUDED',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_INVALID_DATES',
  'SUBSCRIPTION_NOT_STARTED',
  'PLAN_INACTIVE',
]);

const fileTypes = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

const formatDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

const getInitialValues = (patient) => ({
  name: patient?.name || '',
  phone: patient?.phone || '',
  email: patient?.email || '',
  dateOfBirth: formatDateInput(patient?.dateOfBirth),
  gender: patient?.gender || '',
  address: patient?.address || '',
  guardianName: patient?.guardianName || '',
  guardianPhone: patient?.guardianPhone || '',
  guardianRelationship: patient?.guardianRelationship || '',
});

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const validateDocument = (file, messages) => {
  if (!file) return '';
  if (file.size > 5 * 1024 * 1024) return messages.errors.documentTooLarge;
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!extension || fileTypes[extension] !== file.type) {
    return messages.errors.documentInvalid;
  }
  return '';
};

const signedUrlFromResponse = (response) => {
  const url = response?.data?.url;
  if (response?.success !== true || typeof url !== 'string') {
    throw new Error('Invalid guardian identity URL response');
  }
  const parsedUrl = new URL(url);
  if (parsedUrl.protocol !== 'https:') {
    throw new Error('Invalid guardian identity URL protocol');
  }
  return parsedUrl.href;
};

const documentErrorKey = (error) => {
  const status = error.response?.status;
  if (status === 400) return 'documentInvalid';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'documentUnavailable';
  if (status === 413) return 'documentTooLarge';
  if (status === 502 || status === 503 || status >= 500) return 'documentStorage';
  return 'network';
};

const formatDate = (value, locale) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
};

function GuardianIdentityDocument({
  patient,
  messages,
  onEntitlementDenied,
}) {
  const dispatch = useDispatch();
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [documentPresent, setDocumentPresent] = useState(
    typeof patient.guardianIdImage === 'string' && patient.guardianIdImage.length > 0,
  );
  const [busy, setBusy] = useState('');
  const busyRef = useRef(false);
  const requestController = useRef(null);
  const fileInput = useRef(null);

  useEffect(() => () => requestController.current?.abort(), []);

  const isEntitlementError = (error) =>
    error.response?.status === 403 &&
    entitlementCodes.has(error.response?.data?.code);

  const handleUpload = async (event) => {
    event.preventDefault();
    const validationError = validateDocument(selectedFile, messages);
    setFileError(validationError);
    if (!selectedFile || validationError || busyRef.current) return;

    const controller = new AbortController();
    requestController.current?.abort();
    requestController.current = controller;
    busyRef.current = true;
    setBusy('upload');
    setRequestError('');
    try {
      const response = await uploadPatientGuardianIdentity(patient._id, selectedFile, {
        signal: controller.signal,
      });
      if (
        response?.success !== true ||
        typeof response.data?.documentReference !== 'string'
      ) {
        throw new Error('Invalid guardian identity upload response');
      }
      setDocumentPresent(true);
      setSelectedFile(null);
      if (fileInput.current) fileInput.current.value = '';
      dispatch(showToast({
        message: messages.guardianDocument.uploaded,
        severity: 'success',
      }));
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isEntitlementError(error)) {
        onEntitlementDenied();
      } else {
        setRequestError(error.response?.status === 404
          ? 'notFound'
          : documentErrorKey(error));
      }
    } finally {
      if (!controller.signal.aborted) {
        busyRef.current = false;
        setBusy('');
      }
    }
  };

  const viewDocument = async () => {
    if (busyRef.current) return;
    const controller = new AbortController();
    requestController.current?.abort();
    requestController.current = controller;
    busyRef.current = true;
    setBusy('view');
    setRequestError('');
    try {
      const response = await getPatientGuardianIdentity(patient._id, {
        signal: controller.signal,
      });
      window.location.assign(signedUrlFromResponse(response));
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isEntitlementError(error)) {
        onEntitlementDenied();
      } else if (error.response?.status === 404) {
        setDocumentPresent(false);
        setRequestError('');
      } else {
        setRequestError(documentErrorKey(error));
      }
    } finally {
      if (!controller.signal.aborted) {
        busyRef.current = false;
        setBusy('');
      }
    }
  };

  return (
    <section className="mt-6 border-t border-border pt-5">
      <h3 className="text-sm font-bold text-text-primary">{messages.guardianDocument.title}</h3>
      <p className="mt-2 text-sm text-text-secondary" role="status" aria-live="polite">
        {documentPresent
          ? messages.guardianDocument.present
          : messages.guardianDocument.missing}
      </p>
      {requestError && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {messages.errors[requestError]}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => void viewDocument()}
          disabled={!documentPresent || Boolean(busy)}
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy === 'view'
            ? messages.guardianDocument.viewing
            : messages.guardianDocument.view}
        </button>
      </div>
      <form onSubmit={handleUpload} className="mt-5">
        <label htmlFor="guardian-identity-file" className="block text-sm font-semibold text-text-primary">
          {messages.guardianDocument.uploadLabel}
        </label>
        <input
          ref={fileInput}
          id="guardian-identity-file"
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
          disabled={Boolean(busy)}
          aria-describedby={`guardian-file-help${fileError ? ' guardian-file-error' : ''}`}
          onChange={(event) => {
            const file = event.target.files?.[0] || null;
            setSelectedFile(file);
            setFileError(validateDocument(file, messages));
            setRequestError('');
          }}
          className="mt-2 block w-full max-w-xl text-sm text-text-secondary file:me-3 file:rounded-lg file:border-0 file:bg-bg-hover file:px-3 file:py-2 file:font-semibold file:text-text-primary"
        />
        <p id="guardian-file-help" className="mt-2 text-xs leading-5 text-text-muted">
          {messages.guardianDocument.constraints}
        </p>
        {selectedFile && (
          <p className="mt-2 break-all text-xs text-text-secondary">{selectedFile.name}</p>
        )}
        {fileError && (
          <p id="guardian-file-error" className="mt-2 text-sm text-danger" role="alert">
            {fileError}
          </p>
        )}
        {busy === 'upload' && (
          <p className="mt-3 text-sm text-text-secondary" role="status">
            {messages.guardianDocument.uploading}
          </p>
        )}
        <button
          type="submit"
          disabled={!selectedFile || Boolean(fileError) || Boolean(busy)}
          className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {messages.guardianDocument.upload}
        </button>
      </form>
    </section>
  );
}

function PatientDialog({
  mode,
  patient,
  loading,
  loadError,
  onRetry,
  onClose,
  onEdit,
  onSave,
  onSaved,
  onEntitlementDenied,
  canManageGuardianDocument,
  messages,
  locale,
}) {
  const [values, setValues] = useState(() => getInitialValues(patient));
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const title = mode === 'create'
    ? messages.dialog.createTitle
    : mode === 'edit'
      ? messages.dialog.editTitle
      : messages.dialog.detailsTitle;

  const validate = () => {
    const errors = {};
    const requiredFields = [
      'name',
      'phone',
      'guardianName',
      'guardianPhone',
      'guardianRelationship',
    ];
    requiredFields.forEach((field) => {
      if (!values[field].trim()) errors[field] = messages.validation.required;
    });
    if (values.name.trim().length > 120) {
      errors.name = messages.validation.nameMax;
    }
    if (values.guardianRelationship.trim().length > 80) {
      errors.guardianRelationship = messages.validation.relationshipMax;
    }
    if (values.email.trim() && !isValidEmail(values.email.trim())) {
      errors.email = messages.validation.invalidEmail;
    }
    if (
      values.dateOfBirth &&
      Number.isNaN(new Date(`${values.dateOfBirth}T00:00:00`).getTime())
    ) {
      errors.dateOfBirth = messages.validation.invalidDate;
    }
    if (values.gender && !['male', 'female'].includes(values.gender)) {
      errors.gender = messages.validation.invalidGender;
    }
    if (
      mode === 'edit' &&
      patient.dateOfBirth &&
      !values.dateOfBirth
    ) {
      errors.dateOfBirth = messages.validation.cannotClearDate;
    }
    if (mode === 'edit' && patient.gender && !values.gender) {
      errors.gender = messages.validation.cannotClearGender;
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (savingRef.current) return;
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      setFormError(messages.validation.invalidValue);
      return;
    }

    const nextValues = {
      name: values.name.trim(),
      phone: values.phone.trim(),
      email: values.email.trim().toLowerCase(),
      dateOfBirth: values.dateOfBirth,
      gender: values.gender,
      address: values.address.trim(),
      guardianName: values.guardianName.trim(),
      guardianPhone: values.guardianPhone.trim(),
      guardianRelationship: values.guardianRelationship.trim(),
    };
    let payload;
    if (mode === 'create') {
      payload = {
        name: nextValues.name,
        phone: nextValues.phone,
        guardianName: nextValues.guardianName,
        guardianPhone: nextValues.guardianPhone,
        guardianRelationship: nextValues.guardianRelationship,
        ...(nextValues.email ? { email: nextValues.email } : {}),
        ...(nextValues.dateOfBirth ? { dateOfBirth: nextValues.dateOfBirth } : {}),
        ...(nextValues.gender ? { gender: nextValues.gender } : {}),
        ...(nextValues.address ? { address: nextValues.address } : {}),
      };
    } else {
      const previousValues = getInitialValues(patient);
      payload = Object.fromEntries(
        editableFields
          .filter((field) => nextValues[field] !== previousValues[field])
          .map((field) => {
            if (field === 'dateOfBirth' && !nextValues[field]) {
              return [field, previousValues[field]];
            }
            if (field === 'gender' && !nextValues[field]) {
              return [field, previousValues[field]];
            }
            return [field, nextValues[field]];
          })
          .filter(([field, value]) => {
            if (field === 'dateOfBirth' && !values.dateOfBirth) return false;
            if (field === 'gender' && !values.gender) return false;
            return value !== previousValues[field];
          }),
      );
      if (Object.keys(payload).length === 0) {
        setFormError(messages.dialog.noChanges);
        return;
      }
    }

    setSaving(true);
    savingRef.current = true;
    setFieldErrors({});
    setFormError('');
    try {
      const savedPatient = await onSave(payload, mode, patient?._id);
      savingRef.current = false;
      setSaving(false);
      onSaved(savedPatient, mode);
    } catch (error) {
      const status = error.response?.status;
      if (
        status === 403 &&
        entitlementCodes.has(error.response?.data?.code)
      ) {
        savingRef.current = false;
        onEntitlementDenied();
        return;
      }
      const serverErrors = error.response?.data?.errors;
      const mappedErrors = {};
      if (status === 409) {
        mappedErrors.email = messages.errors.conflict;
      } else if (Array.isArray(serverErrors)) {
        serverErrors.forEach(({ field }) => {
          if (editableFields.includes(field)) {
            mappedErrors[field] = field === 'name'
              ? messages.validation.required
              : field === 'email'
                ? messages.validation.invalidEmail
                : field === 'dateOfBirth'
                  ? messages.validation.invalidDate
                  : field === 'gender'
                    ? messages.validation.invalidGender
                    : messages.validation.invalidValue;
          }
        });
      }
      setFieldErrors(mappedErrors);
      setFormError(status === 409
        ? messages.errors.conflict
        : status === 400
          ? messages.errors.badRequest
          : status === 401
            ? messages.errors.unauthorized
            : status === 403
              ? messages.errors.forbidden
              : status === 404
                ? messages.errors.notFound
                : status >= 500
                  ? messages.errors.server
                  : messages.errors.unknown);
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <AccessibleDialog labelledBy="patient-dialog-title" onClose={saving ? () => {} : onClose}>
      <div className="p-5 sm:p-7" dir={locale.startsWith('ar') ? 'rtl' : 'ltr'}>
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              {messages.eyebrow}
            </p>
            <h2 id="patient-dialog-title" className="mt-2 text-xl font-black text-text-primary">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={messages.dialog.close}
            onClick={onClose}
            disabled={saving}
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
          ) : patient ? (
            <>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  [messages.fields.name, patient.name],
                  [messages.fields.phone, patient.phone],
                  ...(patient.email ? [[messages.fields.email, patient.email]] : []),
                  ...(formatDate(patient.dateOfBirth, locale)
                    ? [[messages.fields.dateOfBirth, formatDate(patient.dateOfBirth, locale)]]
                    : []),
                  ...(patient.gender
                    ? [[messages.fields.gender, messages.genders[patient.gender] || patient.gender]]
                    : []),
                  ...(patient.address ? [[messages.fields.address, patient.address]] : []),
                  [messages.fields.guardianName, patient.guardianName],
                  [messages.fields.guardianPhone, patient.guardianPhone],
                  [messages.fields.guardianRelationship, patient.guardianRelationship],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-text-muted">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-text-primary">{value}</dd>
                  </div>
                ))}
              </dl>
              {canManageGuardianDocument && (
                <GuardianIdentityDocument
                  key={patient._id}
                  patient={patient}
                  messages={messages}
                  onEntitlementDenied={onEntitlementDenied}
                />
              )}
              <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
                >
                  {messages.dialog.close}
                </button>
                <button
                  type="button"
                  onClick={onEdit}
                  className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover"
                >
                  {messages.actions.edit}
                </button>
              </div>
            </>
          ) : null
        ) : (
          <form className="mt-5 space-y-4" noValidate onSubmit={handleSubmit}>
            {editableFields.map((field) => {
              const isGender = field === 'gender';
              const fieldId = `patient-${field}`;
              const label = messages.fields[field];
              const inputClass = `mt-1.5 w-full rounded-xl border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
                fieldErrors[field] ? 'border-danger' : 'border-border'
              }`;

              return (
                <label key={field} htmlFor={fieldId} className="block text-sm font-medium text-text-secondary">
                  {label}
                  {isGender ? (
                    <select
                      id={fieldId}
                      name={field}
                      value={values[field]}
                      onChange={handleChange}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={inputClass}
                    >
                      <option value="">{messages.dialog.selectGender}</option>
                      <option value="male">{messages.genders.male}</option>
                      <option value="female">{messages.genders.female}</option>
                    </select>
                  ) : field === 'address' ? (
                    <textarea
                      id={fieldId}
                      name={field}
                      value={values[field]}
                      onChange={handleChange}
                      rows={3}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={inputClass}
                    />
                  ) : (
                    <input
                      id={fieldId}
                      name={field}
                      type={
                        field === 'email'
                          ? 'email'
                          : field === 'dateOfBirth'
                            ? 'date'
                            : 'text'
                      }
                      value={values[field]}
                      onChange={handleChange}
                      maxLength={
                        field === 'name'
                          ? 120
                          : field === 'guardianRelationship'
                            ? 80
                            : undefined
                      }
                      required={[
                        'name',
                        'phone',
                        'guardianName',
                        'guardianPhone',
                        'guardianRelationship',
                      ].includes(field)}
                      autoComplete={field === 'email' ? 'email' : 'off'}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={fieldErrors[field] ? `${fieldId}-error` : undefined}
                      className={inputClass}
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
                disabled={saving}
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving
                  ? messages.dialog.saving
                  : mode === 'create'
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

export default PatientDialog;
