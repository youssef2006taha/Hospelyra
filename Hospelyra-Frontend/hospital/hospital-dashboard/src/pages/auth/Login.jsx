import { useState } from 'react';
import { Eye, EyeOff, Hospital, UserRound } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  loginHospitalAccount,
  loginHospitalEmployee,
} from '../../features/auth/authSlice.js';

function Login({ data }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const dir = useSelector((state) => state.lang.dir);
  const { error, loginStatus, logoutStatus, status } = useSelector((state) => state.auth);
  const [context, setContext] = useState('platform');
  const [hospitalCode, setHospitalCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const isSubmitting = loginStatus === 'pending';
  const isRestoring = status === 'idle' || status === 'loading';

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      const action = context === 'platform'
        ? await dispatch(loginHospitalAccount({ email, password })).unwrap()
        : await dispatch(loginHospitalEmployee({ hospitalCode, email, password })).unwrap();
      const role = action.session.role;
      navigate(
        context === 'platform' || role === 'admin' || role === 'supervisor'
          ? '/overview'
          : '/workspace',
        { replace: true },
      );
    } catch {
      // The rejected thunk stores the backend message in auth state.
    }
  };

  if (status === 'authenticated') return <Navigate to="/" replace />;

  const loginData = data;

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg-main px-4 py-10 text-text-primary" dir={dir}>
      <section className="w-full max-w-md rounded-[30px] border border-border bg-bg-surface p-7 shadow-[0_25px_80px_rgba(91,72,138,0.12)] sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light text-primary">
            {context === 'platform' ? <Hospital size={28} /> : <UserRound size={28} />}
          </div>
          <h1 className="mt-5 text-3xl font-black text-text-primary">{loginData.title}</h1>
          <p className="mt-3 text-sm text-text-secondary">{loginData.subtitle}</p>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-2 rounded-2xl bg-bg-secondary p-1">
          {['platform', 'employee'].map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={context === tab}
              onClick={() => setContext(tab)}
              className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                context === tab
                  ? 'bg-bg-surface text-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {loginData.tabs[tab]}
            </button>
          ))}
        </div>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          {context === 'employee' && (
            <label className="block text-sm font-semibold text-text-secondary">
              {loginData.hospitalCode}
              <input
                type="text"
                autoComplete="organization"
                required
                value={hospitalCode}
                onChange={(event) => setHospitalCode(event.target.value)}
                className="mt-2 w-full rounded-2xl border border-border bg-bg-secondary px-4 py-3 text-text-primary outline-none transition focus:border-primary"
              />
            </label>
          )}

          <label className="block text-sm font-semibold text-text-secondary">
            {loginData.email}
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-2xl border border-border bg-bg-secondary px-4 py-3 text-text-primary outline-none transition focus:border-primary"
            />
          </label>

          <label className="block text-sm font-semibold text-text-secondary">
            {loginData.password}
            <div className="relative mt-2">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-border bg-bg-secondary px-4 py-3 pe-11 text-text-primary outline-none transition focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 end-3 flex items-center text-text-muted"
                aria-label={showPassword ? loginData.hidePassword : loginData.showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {error && <p className="text-sm text-rose-500" role="alert">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting || isRestoring || logoutStatus === 'pending'}
            className="w-full rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-text-inverse transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? loginData.signingIn : loginData.submit}
          </button>
        </form>
      </section>
    </main>
  );
}

export default Login;
