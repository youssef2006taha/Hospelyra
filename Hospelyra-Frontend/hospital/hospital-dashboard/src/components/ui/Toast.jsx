import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearToast, hideToast } from '../../features/app/ui/toast/toastSlice.js';

const severityStyles = {
  success: 'border-success/30 text-success',
  warning: 'border-warning/30 text-warning',
  error: 'border-danger/30 text-danger',
  info: 'border-primary/30 text-primary',
};

function Toast({ closeLabel }) {
  const dispatch = useDispatch();
  const { open, message, severity } = useSelector((state) => state.toast);

  useEffect(() => {
    if (!open) return undefined;

    const timeout = window.setTimeout(() => {
      dispatch(hideToast());
      dispatch(clearToast());
    }, 3000);

    return () => window.clearTimeout(timeout);
  }, [dispatch, open, message, severity]);

  if (!open || !message) return null;

  return (
    <div
      role={severity === 'error' ? 'alert' : 'status'}
      className={`fixed end-4 top-4 z-50 flex items-center gap-3 rounded-xl border bg-bg-surface px-4 py-3 text-sm shadow-lg sm:end-6 sm:top-6 ${severityStyles[severity] || severityStyles.info}`}
    >
      <span>{message}</span>
      <button
        type="button"
        aria-label={closeLabel}
        onClick={() => {
          dispatch(hideToast());
          dispatch(clearToast());
        }}
        className="rounded px-1 text-current hover:bg-bg-hover"
      >
        ×
      </button>
    </div>
  );
}

export default Toast;
