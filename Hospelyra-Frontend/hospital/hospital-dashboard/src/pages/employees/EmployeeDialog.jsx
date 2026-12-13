import { useRef, useState } from 'react';
import AccessibleDialog from '../../components/ui/AccessibleDialog.jsx';

const allowedRoles = ['admin', 'supervisor', 'receptionist', 'doctor'];
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*]).+$/;
const bcryptPattern = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

const formatDate = (value, locale) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const getApiError = (error, messages) => {
  const status = error.response?.status;
  const statusMessages = {
    400: messages.errors.badRequest,
    401: messages.errors.unauthorized,
    403: messages.errors.forbidden,
    404: messages.errors.notFound,
    409: messages.errors.conflict,
  };
  if (status === 409) return { message: messages.errors.conflict, emailError: true };
  if (status >= 500) return { message: messages.errors.server };
  return { message: statusMessages[status] || messages.errors.unknown };
};

function EmployeeDialog({
  mode,
  employee,
  loading,
  loadError,
  onRetry,
  onClose,
  onEdit,
  onSave,
  onSaved,
  messages,
  locale,
}) {
  const [values, setValues] = useState({
    name: employee?.name || '',
    email: employee?.email || '',
    phone: employee?.phone || '',
    role: employee?.role || '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const title =
    mode === 'create'
      ? messages.dialog.createTitle
      : mode === 'edit'
        ? messages.dialog.editTitle
        : messages.dialog.detailsTitle;
  const closeDialog = saving ? () => {} : onClose;

  const validate = () => {
    const errors = {};
    const name = values.name.trim();
    const email = values.email.trim();
    const password = values.password.trim();
    if (!name) errors.name = messages.dialog.required;
    if (!email) errors.email = messages.dialog.required;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = messages.dialog.invalidEmail;
    }
    if (!allowedRoles.includes(values.role)) errors.role = messages.dialog.invalidRole;
    if (mode === 'create') {
      if (password.length < 8 || password.length > 128) {
        errors.password = messages.dialog.passwordLength;
      } else if (bcryptPattern.test(password)) {
        errors.password = messages.dialog.passwordPlainText;
      } else if (!passwordPattern.test(password)) {
        errors.password = messages.dialog.passwordComplexity;
      }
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
      setFormError(messages.dialog.invalidRequest);
      return;
    }

    const nextValues = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone.trim(),
      role: values.role,
    };
    let payload;
    if (mode === 'create') {
      const { phone, ...requiredValues } = nextValues;
      payload = {
        ...requiredValues,
        password: values.password.trim(),
        ...(phone ? { phone } : {}),
      };
    } else {
      const previousValues = {
        name: employee.name || '',
        email: (employee.email || '').trim().toLowerCase(),
        phone: employee.phone || '',
        role: employee.role,
      };
      payload = Object.fromEntries(
        Object.entries(nextValues).filter(([field, value]) => value !== previousValues[field]),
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
      const savedEmployee = await onSave(payload);
      savingRef.current = false;
      setSaving(false);
      onSaved(savedEmployee, mode);
    } catch (error) {
      const apiError = getApiError(error, messages);
      const serverErrors = error.response?.data?.errors;
      const mappedErrors = {};
      if (Array.isArray(serverErrors)) {
        serverErrors.forEach(({ field, message }) => {
          if (!['name', 'email', 'phone', 'role', 'password'].includes(field)) return;
          if (field === 'password') {
            const detail = typeof message === 'string' ? message.toLowerCase() : '';
            mappedErrors.password = detail.includes('plain text')
              ? messages.dialog.passwordPlainText
              : detail.includes('length') || detail.includes('at least')
                ? messages.dialog.passwordLength
                : messages.dialog.passwordComplexity;
          } else if (field === 'email') {
            mappedErrors.email = apiError.emailError
              ? messages.errors.conflict
              : messages.dialog.invalidEmail;
          } else if (field === 'name') {
            mappedErrors.name = messages.dialog.required;
          } else if (field === 'role') {
            mappedErrors.role = messages.dialog.invalidRole;
          } else {
            mappedErrors.phone = messages.dialog.invalidRequest;
          }
        });
      }
      setFieldErrors(mappedErrors);
      setFormError(apiError.message);
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <AccessibleDialog
      labelledBy="employee-dialog-title"
      onClose={closeDialog}
    >
      <div className="p-5 sm:p-7" dir={locale.startsWith('ar') ? 'rtl' : 'ltr'}>
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              {messages.eyebrow}
            </p>
            <h2 id="employee-dialog-title" className="mt-2 text-xl font-black text-text-primary">
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={messages.dialog.close}
            onClick={closeDialog}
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
              <p className="text-sm text-danger">{loadError || messages.dialog.loadError}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
              >
                {messages.dialog.retry}
              </button>
            </div>
          ) : employee ? (
            <>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  [messages.fields.name, employee.name],
                  [messages.fields.email, employee.email],
                  [messages.fields.phone, employee.phone || '—'],
                  [messages.fields.role, messages.roles[employee.role] || employee.role],
                  [messages.fields.active, employee.isActive ? messages.status.active : messages.status.inactive],
                  [messages.fields.createdAt, formatDate(employee.createdAt, locale)],
                  [messages.fields.updatedAt, formatDate(employee.updatedAt, locale)],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-text-muted">{label}</dt>
                    <dd className="mt-1 break-words text-sm font-medium text-text-primary">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={closeDialog}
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
            {['name', 'email', 'phone', 'role', ...(mode === 'create' ? ['password'] : [])].map((field) => {
              const isRole = field === 'role';
              const fieldId = `employee-${field}`;
              const inputClass = `mt-1.5 w-full rounded-xl border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
                fieldErrors[field] ? 'border-danger' : 'border-border'
              }`;

              return (
                <label key={field} htmlFor={fieldId} className="block text-sm font-medium text-text-secondary">
                  {messages.fields[field]}
                  {isRole ? (
                    <select
                      id={fieldId}
                      name={field}
                      value={values.role}
                      onChange={handleChange}
                      aria-invalid={Boolean(fieldErrors.role)}
                      aria-describedby={fieldErrors.role ? `${fieldId}-error` : undefined}
                      className={inputClass}
                    >
                      <option value="" disabled>{messages.dialog.invalidRole}</option>
                      {allowedRoles.map((role) => (
                        <option key={role} value={role}>{messages.roles[role]}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={fieldId}
                      name={field}
                      type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'}
                      value={values[field]}
                      onChange={handleChange}
                      autoComplete={field === 'password' ? 'new-password' : field === 'email' ? 'email' : 'off'}
                      autoFocus={field === 'name'}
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
                onClick={closeDialog}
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

export default EmployeeDialog;
