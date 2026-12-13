import { Mail, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useSelector } from 'react-redux';

function Profile({ staticData }) {
  const dir = useSelector((state) => state.lang.dir);
  const account = useSelector((state) => state.auth.account);

  const roleLabel = account?.role === 'superAdmin'
    ? staticData.roles.superAdmin
    : account?.role === 'platformAdmin'
      ? staticData.roles.platformAdmin
      : account?.role || '—';

  return (
    <div className="space-y-6" dir={dir}>
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-primary">{staticData.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-black text-text-primary md:text-4xl">{staticData.title}</h1>
      </div>

      <div className="max-w-3xl rounded-[28px] border border-border bg-bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-4 border-b border-border pb-5">
          {account?.avatar ? (
            <img
              src={account.avatar}
              alt=""
              className="h-16 w-16 rounded-2xl bg-primary-light object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light text-primary">
              <UserCircle2 size={32} />
            </div>
          )}
          <div>
            <h2 className="text-2xl font-black text-text-primary">{account?.username || '—'}</h2>
            <p className="text-sm text-text-secondary">{roleLabel}</p>
          </div>
        </div>

        <dl className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-bg-secondary p-4">
            <dt className="flex items-center gap-2 text-sm text-text-muted">
              <Mail size={16} />
              {staticData.fields.email}
            </dt>
            <dd className="mt-2 break-words font-semibold text-text-primary">{account?.email || '—'}</dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary p-4">
            <dt className="text-sm text-text-muted">{staticData.fields.phone}</dt>
            <dd className="mt-2 font-semibold text-text-primary">{account?.phone || '—'}</dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary p-4">
            <dt className="text-sm text-text-muted">{staticData.fields.role}</dt>
            <dd className="mt-2 font-semibold text-text-primary">{roleLabel}</dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary p-4">
            <dt className="flex items-center gap-2 text-sm text-text-muted">
              <ShieldCheck size={16} />
              {staticData.fields.isActive}
            </dt>
            <dd className="mt-2 font-semibold text-text-primary">
              {account?.isActive === true
                ? staticData.status.active
                : account?.isActive === false
                  ? staticData.status.inactive
                  : staticData.status.unavailable}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-bg-secondary p-4">
            <dt className="text-sm text-text-muted">{staticData.fields.isVerified}</dt>
            <dd className="mt-2 font-semibold text-text-primary">
              {account?.isVerified === true
                ? staticData.status.verified
                : account?.isVerified === false
                  ? staticData.status.unverified
                  : staticData.status.unavailable}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

export default Profile;
