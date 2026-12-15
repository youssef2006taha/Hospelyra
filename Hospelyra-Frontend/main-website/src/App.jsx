import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import { staticData } from './data/data.js';

import AppLayout from './components/layout/AppLayout.jsx';
import Toast from './components/ui/Toast.jsx';
import Home from './pages/home/Home.jsx';
import FAQs from './pages/faqs/FAQs.jsx';
// import Contact from './pages/contact/Contact.jsx';
import Profile from './pages/profile/Profile.jsx';
import Login from './pages/login/Login.jsx';
import Register from './pages/register/Register.jsx';
import RequireAuth from './components/auth/RequireAuth.jsx';
import {
  platformSessionExpired,
  restorePlatformSession,
} from './features/auth/authSlice.js';
import { AUTH_SESSION_EXPIRED_EVENT } from './api/tokenStorage.js';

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
      if (event.detail?.context === 'platform') {
        dispatch(platformSessionExpired());
      }
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, [dispatch]);

  useEffect(() => {
    dispatch(restorePlatformSession());
  }, [dispatch]);

  return (
    <>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/home" replace />} />
          <Route path="home" element={<Home data={data.home} />} />
          <Route path="faqs" element={<FAQs data={data.faqs} />} />
          {/*<Route path="contact" element={<Contact data={data.contact} />} />*/}
          <Route
            path="profile"
            element={
              <RequireAuth
                messages={data.layout.session}
                allowedRoles={['superAdmin', 'platformAdmin', 'hospitalAccount']}
              >
                <Profile data={data.profile} />
              </RequireAuth>
            }
          />

          <Route path="login" element={<Login data={data.auth.login} />} />
          <Route path="register" element={<Register data={data.auth.register} />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Route>
      </Routes>
      <Toast />
    </>
  );
}

export default App;
