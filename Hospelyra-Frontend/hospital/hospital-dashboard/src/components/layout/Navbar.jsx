import { ArrowLeftRight, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { toggleLanguage } from '../../features/app/lang/langSlice.js';
import { toggleSidebarSm } from '../../features/app/layout/layoutSlice.js';
import { showToast } from '../../features/app/ui/toast/toastSlice.js';
import { toggleTheme } from '../../features/app/ui/uiSlice.js';
import { logoutActiveSession } from '../../features/auth/authSlice.js';

function Navbar({ data, session }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useSelector((state) => state.ui.theme);
  const logoutStatus = useSelector((state) => state.auth.logoutStatus);
  const { sidebarMode, hideSidebar } = useSelector((state) => state.layout);
  const name = [session?.username, session?.name, session?.email]
    .find((value) => typeof value === 'string' && value.trim()) || data.header.unknownUser;
  const role = data.header.roles[session?.role] || data.header.unknownRole;
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('');

  const handleLogout = async () => {
    try {
      await dispatch(logoutActiveSession()).unwrap();
      dispatch(showToast({ message: data.header.signedOut, severity: 'success' }));
    } catch (error) {
      dispatch(showToast({
        message: typeof error === 'string' ? error : data.header.logoutFailed,
        severity: 'error',
      }));
    }
  };

  const handleSwitchAccount = async () => {
    try {
      await dispatch(logoutActiveSession()).unwrap();
    } catch (error) {
      dispatch(showToast({
        message: typeof error === 'string' ? error : data.header.logoutFailed,
        severity: 'error',
      }));
    }
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border bg-bg-navbar px-4 md:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <button
          id="hospital-dashboard-navigation-toggle"
          type="button"
          aria-label={data.navigation.toggle}
          aria-controls="hospital-dashboard-sidebar"
          aria-expanded={sidebarMode === 'hidden' ? !hideSidebar : true}
          onClick={() => dispatch(toggleSidebarSm())}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-bg-hover text-text-secondary hover:bg-bg-active sm:hidden"
        >
          <Menu size={19} />
        </button>
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-sm font-semibold text-text-primary">
            {data.header.workspace}
          </p>
          <p className="mt-0.5 truncate text-xs text-text-muted">{name}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          aria-label={data.header.languageLabel}
          onClick={() => dispatch(toggleLanguage())}
          className="rounded-xl border border-border bg-bg-card px-3 py-2 text-xs font-semibold text-text-primary hover:bg-bg-hover sm:text-sm"
        >
          {data.header.language}
        </button>
        <button
          type="button"
          aria-label={theme === 'dark' ? data.header.lightTheme : data.header.darkTheme}
          onClick={() => dispatch(toggleTheme())}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-bg-hover text-text-primary hover:bg-bg-active"
        >
          {theme === 'dark' ? (
            <Sun size={18} className="text-warning" />
          ) : (
            <Moon size={18} />
          )}
        </button>
        <button
          type="button"
          onClick={handleSwitchAccount}
          disabled={logoutStatus === 'pending'}
          aria-label={data.header.switchAccount}
          title={data.header.switchAccount}
          className="flex h-10 items-center gap-2 rounded-xl border border-border bg-bg-card px-3 text-xs font-semibold text-text-primary hover:bg-bg-hover disabled:opacity-60 sm:text-sm"
        >
          <ArrowLeftRight size={16} />
          <span className="hidden sm:inline">{data.header.switchAccount}</span>
        </button>
        <button
          type="button"
          aria-label={logoutStatus === 'pending' ? data.header.signingOut : data.header.logout}
          onClick={handleLogout}
          disabled={logoutStatus === 'pending'}
          className="flex h-10 items-center gap-2 rounded-xl border border-border bg-bg-card px-3 text-xs font-semibold text-text-primary hover:bg-bg-hover disabled:opacity-60 sm:text-sm"
        >
          <LogOut size={16} />
          <span className="hidden sm:inline">
            {logoutStatus === 'pending' ? data.header.signingOut : data.header.logout}
          </span>
        </button>

        <div className="ms-1 hidden items-center gap-3 border-s border-border ps-3 sm:flex">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-light text-sm font-bold text-primary">
            {initials}
          </div>
          <div className="hidden min-w-0 xl:block">
            <p className="max-w-36 truncate text-sm font-semibold text-text-primary">
              {name}
            </p>
            <p className="max-w-36 truncate text-xs text-text-muted">
              {role}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
