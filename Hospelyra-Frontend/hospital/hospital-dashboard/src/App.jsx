import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import FeatureGate from './components/auth/FeatureGate.jsx';
import Toast from './components/ui/Toast.jsx';
import { staticData } from './data/data.js';
import Documents from './pages/documents/Documents.jsx';
import Employees from './pages/employees/Employees.jsx';
import Overview from './pages/overview/Overview.jsx';
import Patients from './pages/patients/Patients.jsx';
import Profile from './pages/profile/Profile.jsx';
import Sessions from './pages/sessions/Sessions.jsx';
import Subscription from './pages/subscription/Subscription.jsx';
import Login from './pages/auth/Login.jsx';
import RequireAuth from './components/auth/RequireAuth.jsx';
import {
  activeSessionExpired,
  restoreActiveSession,
} from './features/auth/authSlice.js';
import Workspace from './pages/workspace/Workspace.jsx';
import { AUTH_SESSION_EXPIRED_EVENT } from './api/tokenStorage.js';

function LandingRedirect({ messages }) {
  const { status, activeContext, platformSession, employeeSession } = useSelector((state) => state.auth);
  if (status === 'idle' || status === 'loading') {
    return <p className="p-8 text-center text-text-muted" role="status">{messages.checking}</p>;
  }
  if (status !== 'authenticated') return <Navigate to="/login" replace />;

  const session = activeContext === 'platform' ? platformSession : employeeSession;
  const homePath = ['receptionist', 'doctor'].includes(session?.role) ? '/workspace' : '/overview';
  return <Navigate to={homePath} replace />;
}

function App() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const dir = useSelector((state) => state.lang.dir);
  const language = useSelector((state) => state.lang.current);
  const data = staticData[language];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dir = dir;
    document.documentElement.lang = language;
  }, [theme, dir, language]);

  useEffect(() => {
    const handleExpiredSession = (event) => {
      dispatch(activeSessionExpired(event.detail?.context));
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, [dispatch]);

  useEffect(() => {
    dispatch(restoreActiveSession());
  }, [dispatch]);

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingRedirect messages={data.layout.session} />} />
        <Route path="login" element={<Login data={data.auth.login} />} />
        <Route element={<RequireAuth messages={data.layout.session} />}>
          <Route element={<AppLayout data={data.layout} />}>
            <Route
              path="overview"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['platform', 'employee']}
                  allowedRoles={['hospitalAccount', 'admin', 'supervisor']}
                >
                  <Overview staticData={data.pages.overview} />
                </RequireAuth>
              }
            />
            <Route
              path="employees"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['platform']}
                  allowedRoles={['hospitalAccount']}
                >
                  <FeatureGate
                    featureKey="employeeManagement"
                    messages={data.pages.featureAccess}
                  >
                    <Employees staticData={data.pages.employees} />
                  </FeatureGate>
                </RequireAuth>
              }
            />
            <Route
              path="patients"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['employee']}
                  allowedRoles={['admin', 'supervisor', 'receptionist']}
                >
                  <FeatureGate
                    featureKey="patientManagement"
                    messages={data.pages.featureAccess}
                  >
                    <Patients staticData={data.pages.patients} />
                  </FeatureGate>
                </RequireAuth>
              }
            />
            <Route
              path="sessions"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['employee']}
                  allowedRoles={['admin', 'supervisor', 'receptionist', 'doctor']}
                >
                  <FeatureGate
                    featureKey="sessionManagement"
                    messages={data.pages.featureAccess}
                  >
                    <Sessions staticData={data.pages.sessions} />
                  </FeatureGate>
                </RequireAuth>
              }
            />
            <Route
              path="documents"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['platform']}
                  allowedRoles={['hospitalAccount']}
                >
                  <Documents staticData={data.pages.documents} />
                </RequireAuth>
              }
            />
            <Route
              path="subscription"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['platform']}
                  allowedRoles={['hospitalAccount']}
                >
                  <Subscription staticData={data.pages.placeholders.subscription} />
                </RequireAuth>
              }
            />
            <Route path="profile" element={<Profile staticData={data.pages.profile} />} />
            <Route
              path="workspace"
              element={
                <RequireAuth
                  messages={data.layout.session}
                  allowedContexts={['employee']}
                  allowedRoles={['receptionist', 'doctor']}
                >
                  <Workspace
                    staticData={data.pages.workspace}
                    sessionErrors={data.pages.sessionErrors}
                  />
                </RequireAuth>
              }
            />
          </Route>
        </Route>
        <Route path="*" element={<LandingRedirect messages={data.layout.session} />} />
      </Routes>
      <Toast closeLabel={data.layout.toast.close} />
    </>
  );
}

export default App;
