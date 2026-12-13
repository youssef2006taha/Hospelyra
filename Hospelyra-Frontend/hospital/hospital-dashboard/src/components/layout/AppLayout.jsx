import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet } from 'react-router-dom';
import { getHospitalDashboard } from '../../api/dashboard.api.js';
import { closeSidebar, setSidebarMode } from '../../features/app/layout/layoutSlice.js';
import Navbar from './Navbar.jsx';
import Sidebar from './Sidebar.jsx';

function AppLayout({ data }) {
  const dispatch = useDispatch();
  const { sidebarMode, hideSidebar } = useSelector((state) => state.layout);
  const dir = useSelector((state) => state.lang.dir);
  const auth = useSelector((state) => state.auth);
  const session =
    auth.activeContext === 'platform' ? auth.platformSession : auth.employeeSession;
  const role = session?.role;
  const canLoadDashboard =
    (auth.activeContext === 'platform' && role === 'hospitalAccount') ||
    (auth.activeContext === 'employee' && ['admin', 'supervisor'].includes(role));
  const dashboardKey = `${auth.activeContext}:${session?._id || ''}`;
  const [dashboard, setDashboard] = useState(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;

      if (width < 640) {
        dispatch(setSidebarMode('hidden'));
        dispatch(closeSidebar());
      } else if (width < 1024) {
        dispatch(setSidebarMode('mini'));
      } else {
        dispatch(setSidebarMode('full'));
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [dispatch]);

  useEffect(() => {
    if (!canLoadDashboard) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setDashboard({ key: dashboardKey, data: null, loading: true, error: false });
      try {
        const response = await getHospitalDashboard(auth.activeContext, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response?.success !== true || !response.data?.featureAccess) {
          throw new Error('Invalid hospital dashboard response');
        }
        setDashboard({ key: dashboardKey, data: response.data, loading: false, error: false });
      } catch {
        if (!controller.signal.aborted) {
          setDashboard({ key: dashboardKey, data: null, loading: false, error: true });
        }
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [auth.activeContext, canLoadDashboard, dashboardKey, retryKey]);

  const dashboardState = useMemo(
    () => canLoadDashboard && dashboard?.key === dashboardKey
      ? dashboard
      : { data: null, loading: canLoadDashboard, error: false },
    [canLoadDashboard, dashboard, dashboardKey],
  );

  const linkByPath = useMemo(
    () => Object.fromEntries(data.navLinks.map((link) => [link.path, link])),
    [data.navLinks],
  );
  const navLinks = useMemo(() => {
    const link = (path) => linkByPath[path];
    const featureEnabled = (key) => dashboardState.data?.featureAccess?.[key] === true;
    const profile = link('profile');

    if (auth.activeContext === 'platform' && role === 'hospitalAccount') {
      return [
        link('overview'),
        ...(featureEnabled('employeeManagement') ? [link('employees')] : []),
        link('documents'),
        link('subscription'),
        profile,
      ].filter(Boolean);
    }
    if (role === 'admin') {
      return [
        link('overview'),
        ...(featureEnabled('patientManagement') ? [link('patients')] : []),
        ...(featureEnabled('sessionManagement') ? [link('sessions')] : []),
        profile,
      ].filter(Boolean);
    }
    if (role === 'supervisor') {
      return [
        link('overview'),
        ...(featureEnabled('patientManagement') ? [link('patients')] : []),
        ...(featureEnabled('sessionManagement') ? [link('sessions')] : []),
        profile,
      ].filter(Boolean);
    }
    if (role === 'receptionist') {
      return [link('workspace'), link('patients'), link('sessions'), profile].filter(Boolean);
    }
    if (role === 'doctor') {
      return [link('workspace'), link('sessions'), profile].filter(Boolean);
    }
    return [profile].filter(Boolean);
  }, [auth.activeContext, dashboardState.data, linkByPath, role]);
  const contextValue = useMemo(
    () => ({
      ...dashboardState,
      dir,
      retry: () => setRetryKey((current) => current + 1),
    }),
    [dashboardState, dir],
  );
  const homePath = ['doctor', 'receptionist'].includes(role) ? '/workspace' : '/overview';

  return (
    <div className="flex min-h-screen bg-bg-main text-text-primary">
      {sidebarMode === 'hidden' && !hideSidebar && (
        <button
          type="button"
          aria-label={data.navigation.close}
          onClick={() => dispatch(closeSidebar())}
          className="fixed inset-0 z-20 cursor-default bg-slate-950/30 backdrop-blur-[2px]"
        />
      )}

      <Sidebar data={data} navLinks={navLinks} homePath={homePath} />

      <div
        className="relative min-w-0 flex-1"
        inert={sidebarMode === 'hidden' && !hideSidebar}
      >
        <Navbar data={data} session={session} />
        <main className="min-w-0 p-4 md:p-7 lg:p-9" dir={dir}>
          <Outlet context={contextValue} />
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
