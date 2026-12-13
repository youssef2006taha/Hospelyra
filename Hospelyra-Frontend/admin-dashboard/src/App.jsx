import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import { staticData } from './data/data.js';

import AppLayout from './components/layout/AppLayout.jsx';
import Toast from './components/ui/Toast.jsx';
import Overview from './pages/overview/Overview.jsx';
import Hospitals from './pages/hospitals/Hospitals.jsx';
import Plans from './pages/plans/Plans.jsx';
import Subscriptions from './pages/subscriptions/Subscriptions.jsx';
import Profile from './pages/profile/Profile.jsx';
import Login from './pages/auth/login/Login.jsx';
import RequireAuth from './components/auth/RequireAuth.jsx';
import {
  platformSessionExpired,
  restorePlatformSession,
} from './features/auth/authSlice.js';
import { AUTH_SESSION_EXPIRED_EVENT } from './api/tokenStorage.js';

function App() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const language = useSelector((state) => state.lang.current);
  const dir = useSelector((state) => state.lang.dir);
  const data = staticData[language];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.dir = dir;
    document.documentElement.lang = language;
  }, [theme, dir, language]);

  useEffect(() => {
    const handleExpiredSession = (event) => {
      if (event.detail?.context === 'platform') {
        dispatch(platformSessionExpired());
      }
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, [dispatch]);

  useEffect(() => {
    dispatch(restorePlatformSession({ failedMessage: data.layout.session.failed }));
  }, [dispatch, data.layout.session.failed]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/overview" replace />} />
        <Route
          element={
            <RequireAuth
              messages={data.layout.session}
              allowedRoles={['superAdmin', 'platformAdmin']}
            >
              <AppLayout data={data.layout} />
            </RequireAuth>
          }
        >
          <Route path="overview" element={<Overview staticData={data.pages.overview} />} />
          <Route path="hospitals" element={<Hospitals staticData={data.pages.hospitals} />} />
          <Route path="plans" element={<Plans staticData={data.pages.plans} />} />
          <Route path="subscriptions" element={<Subscriptions staticData={data.pages.subscriptions} />} />
          <Route path="profile" element={<Profile staticData={data.pages.profile} />} />
        </Route>

        <Route path="login" element={<Login staticData={data.pages.login} />} />
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Routes>
      <Toast />
    </>
  );
}

export default App;
