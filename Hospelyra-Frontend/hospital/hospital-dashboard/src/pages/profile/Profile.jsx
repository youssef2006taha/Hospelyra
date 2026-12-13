import { useSelector } from 'react-redux';
import PageHeading from '../../components/ui/PageHeading.jsx';

function Profile({ staticData }) {
  const { activeContext, platformSession, employeeSession } = useSelector((state) => state.auth);
  const dir = useSelector((state) => state.lang.dir);
  const session = activeContext === 'platform' ? platformSession : employeeSession;
  const name = [session?.username, session?.name, session?.email]
    .find((value) => typeof value === 'string' && value.trim()) || staticData.unknownValue;
  const roleLabel = staticData.roles[session?.role] || session?.role;
  const profileFields = [
    [staticData.fields.username, session?.username],
    [staticData.fields.name, session?.name],
    [staticData.fields.email, session?.email],
    [staticData.fields.phone, session?.phone],
    [staticData.fields.role, roleLabel],
  ].filter(([, value]) => typeof value === 'string' && value.trim());
  const statuses = [
    ['isVerified', staticData.fields.verified, session?.isVerified],
    ['isActive', staticData.fields.active, session?.isActive],
  ].filter(([, , value]) => typeof value === 'boolean');

  return (
    <div className="space-y-6" dir={dir}>
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
      />
      <section className="max-w-3xl rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
        <div className="flex items-center gap-4 border-b border-border pb-5">
          {typeof session?.avatar === 'string' && session.avatar.trim() ? (
            <img
              src={session.avatar}
              alt=""
              className="h-14 w-14 rounded-2xl object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-light text-lg font-bold text-primary">
              {name.trim().slice(0, 1)}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-text-primary">
              {name}
            </h2>
            {roleLabel && <p className="mt-1 text-sm text-text-muted">{roleLabel}</p>}
          </div>
        </div>

        {profileFields.length > 0 && (
          <dl className="divide-y divide-border">
            {profileFields.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <dt className="text-sm text-text-muted">{label}</dt>
                <dd className="break-all text-sm font-medium text-text-primary sm:text-end">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {statuses.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {statuses.map(([key, label, value]) => (
              <div key={key} className="rounded-xl bg-bg-secondary p-4">
                <p className="text-xs text-text-muted">{label}</p>
                <p className={`mt-1 text-sm font-semibold ${value ? 'text-success' : 'text-text-secondary'}`}>
                  {value ? staticData.statuses.enabled : staticData.statuses.disabled}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default Profile;
