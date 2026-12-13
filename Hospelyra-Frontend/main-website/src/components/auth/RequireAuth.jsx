import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { restorePlatformSession } from '../../features/auth/authSlice.js';

function RequireAuth({ children, messages, allowedRoles }) {
  const dispatch = useDispatch();
  const location = useLocation();
  const { status, account } = useSelector((state) => state.auth);

  if (status === 'idle' || status === 'loading') {
    return <p className="p-8 text-center text-text-muted">{messages.checking}</p>;
  }

  if (status === 'error') {
    return (
      <div className="p-8 text-center text-text-muted" role="alert">
        <p>{messages.failed}</p>
        <button
          type="button"
          onClick={() => dispatch(restorePlatformSession())}
          className="mt-4 rounded-xl bg-primary px-4 py-2 font-semibold text-text-inverse"
        >
          {messages.retry}
        </button>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(account?.role)) {
    return <p className="p-8 text-center text-text-muted" role="alert">{messages.denied}</p>;
  }

  return children;
}

export default RequireAuth;
