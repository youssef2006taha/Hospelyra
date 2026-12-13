import { useSelector } from 'react-redux';
import { useOutletContext } from 'react-router-dom';

function FeatureGate({ featureKey, messages, children }) {
  const { activeContext, employeeSession } = useSelector((state) => state.auth);
  const dashboardState = useOutletContext();
  const role = activeContext === 'platform' ? 'hospitalAccount' : employeeSession?.role;
  const hasDashboardAccess = role === 'hospitalAccount' || ['admin', 'supervisor'].includes(role);

  if (!hasDashboardAccess) return children;

  if (dashboardState.loading) {
    return (
      <div className="rounded-2xl border border-border bg-bg-card p-8 text-center text-sm text-text-secondary" role="status">
        {messages.checking}
      </div>
    );
  }

  if (dashboardState.error) {
    return (
      <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6" role="alert">
        <p className="text-sm text-danger">{messages.failed}</p>
        <button
          type="button"
          onClick={dashboardState.retry}
          className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-text-inverse"
        >
          {messages.retry}
        </button>
      </div>
    );
  }

  if (dashboardState.data?.featureAccess?.[featureKey] !== true) {
    return (
      <section className="rounded-2xl border border-border bg-bg-card p-6" role="status" dir={dashboardState.dir}>
        <h1 className="text-xl font-bold text-text-primary">{messages.unavailableTitle}</h1>
        <p className="mt-2 text-sm leading-6 text-text-secondary">
          {messages.unavailable[featureKey]}
        </p>
      </section>
    );
  }

  return children;
}

export default FeatureGate;
