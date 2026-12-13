import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { loginPlatformSession } from '../../features/auth/authSlice.js';

function Login({ data }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { error, loginStatus, logoutStatus, status } = useSelector((state) => state.auth);
  const isSubmitting = loginStatus === 'pending';
  const isRestoring = status === 'idle' || status === 'loading';

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      await dispatch(loginPlatformSession({ email, password })).unwrap();
      navigate(location.state?.from?.pathname || '/profile', { replace: true });
    } catch {
      // The rejected thunk stores the backend message in auth state.
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-main px-4 py-12 text-text-main">
      <div className="w-full max-w-md rounded-[28px] border border-primary/20 bg-bg-surface p-8 shadow-[0_25px_70px_rgba(38,18,66,0.12)]">
        <div className="mb-8 text-center">
          <h1 className="mb-2 text-3xl font-black tracking-tight text-primary">{data.login}</h1>
          <p className="text-sm font-medium text-text-muted">{data.welcome}</p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="login-email" className="mb-2 block text-sm font-semibold text-text-muted">
              {data.email}
            </label>
            <input
              id="login-email"
              type="email"
              dir="ltr"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-2xl border border-text-light/20 bg-bg-secondary px-4 py-3 text-left text-text-main outline-none transition focus:border-primary"
            />
          </div>

          <div>
            <div className="mb-2">
              <label htmlFor="login-password" className="block text-sm font-semibold text-text-muted">
                {data.password}
              </label>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl border border-text-light/20 bg-bg-secondary px-4 py-3 pe-11 text-left text-text-main outline-none transition focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 end-3 flex items-center text-text-muted"
                aria-label={showPassword ? data.hidePassword : data.showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && <p className="text-sm text-rose-700 dark:text-rose-400" role="alert">{data.error}</p>}

          <button type="submit" disabled={isSubmitting || isRestoring || logoutStatus === 'pending'} className="w-full rounded-2xl bg-primary px-4 py-3.5 font-bold text-text-inverse transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
            {isSubmitting ? data.signingIn : data.enter}
          </button>
        </form>

        <p className="mt-8 text-center text-sm font-medium text-text-muted">
          {data.dontHaveAccount}{' '}
          <Link to="/register" className="font-bold text-primary hover:underline">
            {data.createNewAccount}
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Login;