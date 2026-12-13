
import { useSelector } from 'react-redux';

function Profile({ data }) {
  const { account, hospital } = useSelector((state) => state.auth);
  const accountDetails = [
    { label: data.details.username, value: account.username },
    { label: data.details.email, value: account.email },
    { label: data.details.phone, value: account.phone },
    { label: data.details.role, value: data.roles[account.role] || account.role },
    ...(typeof account.isVerified === 'boolean'
      ? [{ label: data.details.verified, value: account.isVerified ? data.account.verified : data.account.notVerified }]
      : []),
    ...(typeof account.isActive === 'boolean'
      ? [{ label: data.details.status, value: account.isActive ? data.account.active : data.account.inactive }]
      : []),
  ].filter(({ value }) => value !== undefined && value !== null && value !== '');
  const hospitalDetails = hospital
    ? [
      { label: data.hospital.name, value: hospital.name },
      { label: data.hospital.code, value: hospital.hospitalCode },
      { label: data.hospital.status, value: data.hospitalStatuses[hospital.status] || hospital.status },
      { label: data.hospital.country, value: hospital.country },
      { label: data.hospital.city, value: hospital.city },
    ].filter(({ value }) => value !== undefined && value !== null && value !== '')
    : [];

  return (
    <section className="min-h-screen bg-bg-layout py-section-padding">
      <div className="container">
        <div className="mb-8">
          <div>
            <h1 className="text-2xl font-bold text-text-main">{data.title}</h1>
            <p className="mt-1 text-sm text-text-muted">{data.subtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-2xl bg-bg-surface p-card-padding shadow-sm lg:col-span-2">
            <div className="flex flex-col gap-5 border-b border-primary-light pb-6 sm:flex-row sm:items-start">
              {account.avatar ? (
                <img
                  src={account.avatar}
                  alt=""
                  className="h-24 w-24 shrink-0 rounded-full border-4 border-bg-surface object-cover shadow"
                />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-bg-surface bg-primary-light text-primary shadow">
                  <svg className="h-12 w-12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                  </svg>
                </div>
              )}

              <div className="flex-1">
                <h2 className="text-xl font-bold text-text-main">{account.username || account.email}</h2>
                <span className="mt-2 inline-block rounded-full bg-primary-light px-3 py-0.5 text-xs font-medium text-primary">
                  {data.roles[account.role] || account.role}
                </span>
                {account.email && (
                  <p className="mt-3 break-all text-sm text-text-muted">{account.email}</p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-5 pt-6 text-sm">
              {accountDetails.map(({ label, value }) => (
                <div key={label} className="grid grid-cols-3 gap-4">
                  <span className="text-text-muted">{label}</span>
                  <span className="col-span-2 break-all text-text-main">{value}</span>
                </div>
              ))}
            </div>
          </div>

          {hospitalDetails.length > 0 && (
            <div className="flex flex-col gap-4 self-start rounded-2xl bg-bg-surface p-card-padding shadow-sm">
              <h2 className="text-lg font-bold text-text-main">{data.hospital.title}</h2>
              {hospitalDetails.map(({ label, value }) => (
                <div key={label} className="flex flex-col gap-1">
                  <span className="text-sm text-text-muted">{label}</span>
                  <span className="break-all text-sm font-semibold text-text-main">{value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default Profile;