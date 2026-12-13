import { X } from 'lucide-react';

function getFieldValue(value) {
  if (value && typeof value === 'object' && 'label' in value) {
    return value.label;
  }
  return value || '';
}

function RecordModal({ open, mode, record, data, onClose }) {
  if (!open) return null;

  const title =
    mode === 'add'
      ? data.addTitle
      : mode === 'edit'
        ? data.editTitle
        : data.detailsTitle;
  const isReadOnly = mode === 'view';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={data.close}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-950/40 backdrop-blur-[2px]"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-modal-title"
        className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-bg-surface p-5 shadow-xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              {data.eyebrow}
            </p>
            <h2
              id="record-modal-title"
              className="mt-2 text-xl font-black text-text-primary sm:text-2xl"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label={data.close}
            onClick={onClose}
            className="rounded-lg border border-border p-2 text-text-secondary hover:bg-bg-hover"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {data.fields.map((field) => {
            const value = getFieldValue(record?.[field.key]);
            const className =
              'mt-2 w-full rounded-xl border border-border bg-bg-secondary px-3.5 py-2.5 text-sm text-text-primary outline-none focus:border-primary disabled:cursor-default disabled:opacity-80';

            return (
              <label
                key={field.key}
                className={`block text-sm font-medium text-text-secondary ${
                  field.fullWidth ? 'sm:col-span-2' : ''
                }`}
              >
                {field.label}
                {field.type === 'select' ? (
                  <select
                    defaultValue={value}
                    disabled={isReadOnly}
                    className={className}
                  >
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={field.type || 'text'}
                    defaultValue={value}
                    readOnly={isReadOnly}
                    className={className}
                  />
                )}
              </label>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col-reverse justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center">
          <p className="text-xs text-text-muted">{data.prototypeNote}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-secondary hover:bg-bg-hover"
            >
              {data.cancel}
            </button>
            {mode !== 'view' && (
              <button
                type="button"
                className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-text-inverse hover:bg-primary-hover"
              >
                {data.save}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default RecordModal;
