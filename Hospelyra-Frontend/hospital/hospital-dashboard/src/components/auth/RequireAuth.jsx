import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { restoreActiveSession } from '../../features/auth/authSlice.js';

function RequireAuth({ children, messages, allowedContexts, allowedRoles }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const auth = useSelector((state) => state.auth);
  const session =
    auth.activeContext === 'platform' ? auth.platformSession : auth.employeeSession;

  if (auth.status === 'idle' || auth.status === 'loading') {
    return <p className="p-8 text-center text-text-muted">{messages.checking}</p>;
  }

  if (auth.status === 'error') {
    return (
      <div className="p-8 text-center text-text-muted" role="alert">
        <p>{messages.failed}</p>
        <button
          type="button"
          onClick={() => dispatch(restoreActiveSession())}
          className="mt-4 rounded-xl bg-primary px-4 py-2 font-semibold text-text-inverse"
        >
          {messages.retry}
        </button>
      </div>
    );
  }

  if (auth.status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (
    (allowedContexts && !allowedContexts.includes(auth.activeContext)) ||
    (allowedRoles && !allowedRoles.includes(session?.role))
  ) {
    return <p className="p-8 text-center text-text-muted" role="alert">{messages.denied}</p>;
  }

  return children || <Outlet />;
}

export default RequireAuth;
