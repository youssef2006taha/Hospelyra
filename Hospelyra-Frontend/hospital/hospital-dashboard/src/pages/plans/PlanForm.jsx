import { useRef, useState } from 'react';
import useDialogAccessibility from '../../components/ui/useDialogAccessibility.js';

const initialValues = (plan) => ({
  name: plan?.name || '',
  description: plan?.description || '',
  price: plan ? String(plan.price ?? '') : '',
  duration: plan ? String(plan.duration ?? '') : '',
  durationUnit: plan?.durationUnit || 'month',
  isFree: plan?.isFree === true,
  isActive: plan?.isActive !== false,
  features: Array.isArray(plan?.features) ? [...new Set(plan.features)] : [],
});

const sameValues = (left, right) =>
  left.length === right.length && left.every((value) => right.includes(value));

function PlanForm({
  staticData,
  mode,
  plan,
  features,
  featuresLoading,
  featuresError,
  onRetryFeatures,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState(() => initialValues(plan));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef(null);
  const isEditing = mode === 'edit';
  const registry = Array.isArray(features) ? features : [];
  const knownKeys = new Set(registry.map((feature) => feature.key));
  const unregisteredSelectedKeys = values.features.filter((key) => !knownKeys.has(key));

  useDialogAccessibility(dialogRef, true, () => {
    if (!submitting) onCancel();
  });

  const updateValue = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: '' }));
    setServerError('');
  };

  const toggleFeature = (key) => {
    const updated = new Set(values.features);
    if (updated.has(key)) updated.delete(key);
    else updated.add(key);
    updateValue('features', [...updated]);
  };

  const validate = () => {
    const errors = {};
    const name = values.name.trim();
    const description = values.description.trim();
    const price = Number(values.price);
    const duration = Number(values.duration);

    if (!name) errors.name = staticData.validation.nameRequired;
    else if (name.length > 160) errors.name = staticData.validation.nameMax;
    if (description.length > 2000) errors.description = staticData.validation.descriptionMax;
    if (values.price === '' || !Number.isFinite(price) || price < 0) {
      errors.price = staticData.validation.priceInvalid;
    } else if (values.isFree && price !== 0) {
      errors.price = staticData.validation.freePrice;
    } else if (!values.isFree && price <= 0) {
      errors.price = staticData.validation.paidPrice;
    }
    if (!Number.isInteger(duration) || duration < 1) {
      errors.duration = staticData.validation.durationInvalid;
    }
    if (!['day', 'month', 'year'].includes(values.durationUnit)) {
      errors.durationUnit = staticData.validation.durationUnitInvalid;
    }
    if (unregisteredSelectedKeys.length > 0) {
      errors.features = staticData.validation.unregisteredFeatures;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;

    const normalized = {
      name: values.name.trim(),
      description: values.description.trim(),
      price: Number(values.price),
      duration: Number(values.duration),
      durationUnit: values.durationUnit,
      isFree: values.isFree,
      features: [...new Set(values.features)],
    };

    let payload = normalized;
    if (isEditing) {
      const current = initialValues(plan);
      payload = {};
      if (normalized.name !== current.name) payload.name = normalized.name;
      if (normalized.description !== current.description) payload.description = normalized.description;
      if (normalized.price !== Number(current.price)) payload.price = normalized.price;
      if (normalized.duration !== Number(current.duration)) payload.duration = normalized.duration;
      if (normalized.durationUnit !== current.durationUnit) payload.durationUnit = normalized.durationUnit;
      if (normalized.isFree !== current.isFree) payload.isFree = normalized.isFree;
      if (!sameValues(normalized.features, current.features)) payload.features = normalized.features;

      if (Object.keys(payload).length === 0) {
        setServerError(staticData.validation.noChanges);
        return;
      }
    } else {
      payload.isActive = values.isActive;
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      const responseErrors = error.response?.data?.errors;
      if (Array.isArray(responseErrors)) {
        const mappedErrors = {};
        for (const item of responseErrors) {
          if (item?.field && item?.message) mappedErrors[item.field] = item.message;
        }
        setFieldErrors((current) => ({ ...current, ...mappedErrors }));
      }
      setServerError(error.response?.data?.message || staticData.errors.saveFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = (field) =>
    `mt-2 w-full rounded-xl border bg-bg-secondary px-3 py-2.5 text-sm text-text-primary outline-none focus:border-primary ${
      fieldErrors[field] ? 'border-danger' : 'border-border'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/20 p-4 backdrop-blur-sm" role="presentation">
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-border bg-bg-surface p-6 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-form-title"
        aria-describedby={fieldErrors.features ? 'plan-features-error' : undefined}
      >
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{staticData.eyebrow}</p>
          <h2 id="plan-form-title" className="mt-2 text-2xl font-black text-text-primary">
            {isEditing ? staticData.editTitle : staticData.createTitle}
          </h2>
        </div>

        {serverError && (
          <div className="mb-5 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-danger" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-text-secondary md:col-span-2">
              {staticData.fields.name} <span aria-hidden="true">*</span>
              <input
                autoFocus
                required
                maxLength={160}
                value={values.name}
                onChange={(event) => updateValue('name', event.target.value)}
                className={fieldClass('name')}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'plan-name-error' : undefined}
              />
              {fieldErrors.name && <span id="plan-name-error" className="mt-1 block text-xs text-danger">{fieldErrors.name}</span>}
            </label>

            <label className="block text-sm font-medium text-text-secondary md:col-span-2">
              {staticData.fields.description}
              <textarea
                rows={3}
                maxLength={2000}
                value={values.description}
                onChange={(event) => updateValue('description', event.target.value)}
                className={fieldClass('description')}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={fieldErrors.description ? 'plan-description-error' : undefined}
              />
              {fieldErrors.description && <span id="plan-description-error" className="mt-1 block text-xs text-danger">{fieldErrors.description}</span>}
            </label>

            <label className="block text-sm font-medium text-text-secondary">
              {staticData.fields.price} <span aria-hidden="true">*</span>
              <input
                type="number"
                min="0"
                step="any"
                required
                value={values.price}
                onChange={(event) => updateValue('price', event.target.value)}
                className={fieldClass('price')}
                aria-invalid={Boolean(fieldErrors.price)}
                aria-describedby={fieldErrors.price ? 'plan-price-error' : undefined}
              />
              <span className="mt-1 block text-xs text-text-muted">{staticData.fields.priceHelp}</span>
              {fieldErrors.price && <span id="plan-price-error" className="mt-1 block text-xs text-danger">{fieldErrors.price}</span>}
            </label>

            <label className="block text-sm font-medium text-text-secondary">
              {staticData.fields.duration} <span aria-hidden="true">*</span>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={values.duration}
                onChange={(event) => updateValue('duration', event.target.value)}
                className={fieldClass('duration')}
                aria-invalid={Boolean(fieldErrors.duration)}
                aria-describedby={fieldErrors.duration ? 'plan-duration-error' : undefined}
              />
              {fieldErrors.duration && <span id="plan-duration-error" className="mt-1 block text-xs text-danger">{fieldErrors.duration}</span>}
            </label>

            <label className="block text-sm font-medium text-text-secondary">
              {staticData.fields.durationUnit} <span aria-hidden="true">*</span>
              <select
                required
                value={values.durationUnit}
                onChange={(event) => updateValue('durationUnit', event.target.value)}
                className={fieldClass('durationUnit')}
                aria-invalid={Boolean(fieldErrors.durationUnit)}
                aria-describedby={fieldErrors.durationUnit ? 'plan-duration-unit-error' : undefined}
              >
                {['day', 'month', 'year'].map((unit) => (
                  <option key={unit} value={unit}>{staticData.units[unit]}</option>
                ))}
              </select>
              {fieldErrors.durationUnit && <span id="plan-duration-unit-error" className="mt-1 block text-xs text-danger">{fieldErrors.durationUnit}</span>}
            </label>

            <label className="flex items-center gap-3 self-end rounded-xl border border-border bg-bg-secondary px-4 py-3 text-sm font-medium text-text-secondary">
              <input
                type="checkbox"
                checked={values.isFree}
                onChange={(event) => updateValue('isFree', event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              {staticData.fields.isFree}
            </label>

            {!isEditing && (
              <label className="flex items-center gap-3 rounded-xl border border-border bg-bg-secondary px-4 py-3 text-sm font-medium text-text-secondary md:col-span-2">
                <input
                  type="checkbox"
                  checked={values.isActive}
                  onChange={(event) => updateValue('isActive', event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                {staticData.fields.activeOnCreate}
              </label>
            )}
          </div>

          <fieldset
            className="mt-6"
            disabled={featuresLoading || Boolean(featuresError)}
            aria-invalid={Boolean(fieldErrors.features)}
          >
            <legend className="font-bold text-text-primary">{staticData.fields.features}</legend>
            {fieldErrors.features && (
              <p id="plan-features-error" className="mt-2 text-sm text-danger" role="alert">
                {fieldErrors.features}
              </p>
            )}
            {featuresLoading && <p className="mt-2 text-sm text-text-secondary" role="status">{staticData.featuresLoading}</p>}
            {featuresError && (
              <div className="mt-3 rounded-xl border border-danger/30 bg-danger/5 p-3" role="alert">
                <p className="text-sm text-danger">{featuresError}</p>
                <button
                  type="button"
                  onClick={onRetryFeatures}
                  className="mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-text-inverse"
                >
                  {staticData.retry}
                </button>
              </div>
            )}
            {!featuresLoading && !featuresError && registry.length === 0 && (
              <p className="mt-2 text-sm text-text-muted">{staticData.noFeatures}</p>
            )}
            {!featuresLoading && !featuresError && registry.length > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {registry.map((feature) => (
                  <label key={feature.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-bg-secondary p-3">
                    <input
                      type="checkbox"
                      checked={values.features.includes(feature.key)}
                      onChange={() => toggleFeature(feature.key)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <span>
                      <span className="block font-semibold text-text-primary">
                        {feature.displayName || feature.key}
                      </span>
                      {feature.description && (
                        <span className="mt-1 block text-xs leading-5 text-text-secondary">{feature.description}</span>
                      )}
                    </span>
                  </label>
                ))}
                {unregisteredSelectedKeys.map((key) => (
                  <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-warning/40 bg-warning/5 p-3">
                    <input
                      type="checkbox"
                      checked
                      onChange={() => toggleFeature(key)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <span>
                      <span className="block font-semibold text-text-primary">{key}</span>
                      <span className="mt-1 block text-xs text-warning">{staticData.unregisteredFeature}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-text-secondary disabled:opacity-60"
            >
              {staticData.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting || featuresLoading || Boolean(featuresError)}
              className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-text-inverse disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? staticData.saving : isEditing ? staticData.saveChanges : staticData.create}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default PlanForm;
