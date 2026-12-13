const statusStyles = {
  active: 'bg-success/10 text-success',
  completed: 'bg-success/10 text-success',
  verified: 'bg-success/10 text-success',
  scheduled: 'bg-primary/10 text-primary',
  inProgress: 'bg-sky-500/10 text-sky-700 dark:text-sky-400',
  review: 'bg-warning/10 text-warning',
  pending: 'bg-warning/10 text-warning',
  onLeave: 'bg-warning/10 text-warning',
  followUp: 'bg-warning/10 text-warning',
  inactive: 'bg-bg-hover text-text-secondary',
  cancelled: 'bg-danger/10 text-danger',
};

function StatusBadge({ status }) {
  const key = typeof status === 'object' ? status.key : status;
  const label = typeof status === 'object' ? status.label : status;

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        statusStyles[key] || 'bg-bg-hover text-text-secondary'
      }`}
    >
      {label}
    </span>
  );
}

export default StatusBadge;
