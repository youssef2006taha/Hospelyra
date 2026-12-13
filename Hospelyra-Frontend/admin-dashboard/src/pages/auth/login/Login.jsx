import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { loginPlatformSession } from '../../../features/auth/authSlice.js';

function Login({ staticData }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const dir = useSelector((state) => state.lang.dir);
  const { error, loginStatus, logoutStatus, status } = useSelector((state) => state.auth);
  const isSubmitting = loginStatus === 'pending';
  const isRestoring = status === 'idle' || status === 'loading';

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await dispatch(loginPlatformSession({
      email,
      password,
      messages: staticData.errors,
    }));
    if (loginPlatformSession.fulfilled.match(result)) {
      navigate(location.state?.from?.pathname || '/overview', { replace: true });
    }
  };

  if (status === 'authenticated') {
    return <Navigate to={location.state?.from?.pathname || '/overview'} replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-main px-4 py-10 text-text-primary" dir={dir}>
      <div className="w-full max-w-md rounded-[30px] border border-border bg-bg-surface p-8 shadow-[0_25px_80px_rgba(91,72,138,0.12)]">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-light text-primary">
            <ShieldCheck size={28} />
          </div>
          <h1 className="mt-5 text-3xl font-black text-text-primary">{staticData.title}</h1>
          <p className="mt-3 text-sm text-text-secondary">{staticData.subtitle}</p>
        </div>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold text-text-secondary">
            {staticData.fields.email}
            <input
              type="email"
              dir="ltr"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={staticData.fields.emailPlaceholder}
              className="mt-2 w-full rounded-2xl border border-border bg-bg-secondary px-4 py-3 text-left text-text-primary outline-none transition focus:border-primary"
            />
          </label>

          <label className="block text-sm font-semibold text-text-secondary">
            {staticData.fields.password}
            <div className="relative mt-2">
              <input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-border bg-bg-secondary px-4 py-3 pe-11 text-left text-text-primary outline-none transition focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 end-3 flex items-center text-text-muted"
                aria-label={showPassword ? staticData.actions.hidePassword : staticData.actions.showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          {error && <p className="text-sm text-rose-500" role="alert">{error}</p>}

          <button type="submit" disabled={isSubmitting || isRestoring || logoutStatus === 'pending'} className="w-full rounded-2xl bg-primary px-4 py-3.5 text-sm font-semibold text-text-inverse transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting ? staticData.status.signingIn : staticData.actions.login}
          </button>
        </form>

      </div>
    </div>
  );
}

export default Login;