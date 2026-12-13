import { Bell, Building2, Globe2, Moon, Palette, Sun } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import PageHeading from '../../components/ui/PageHeading.jsx';
import { toggleLanguage } from '../../features/app/lang/langSlice.js';
import { toggleTheme } from '../../features/app/ui/uiSlice.js';

function Settings({ staticData }) {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.ui.theme);
  const language = useSelector((state) => state.lang.current);

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
              <Palette size={19} />
            </div>
            <div>
              <h2 className="font-bold text-text-primary">{staticData.appearanceTitle}</h2>
              <p className="mt-1 text-xs text-text-muted">{staticData.appearanceDescription}</p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-border">
            <div className="flex items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-3">
                {theme === 'dark' ? (
                  <Moon size={17} className="text-text-muted" />
                ) : (
                  <Sun size={17} className="text-text-muted" />
                )}
                <div>
                  <p className="text-sm font-semibold text-text-primary">{staticData.themeLabel}</p>
                  <p className="mt-1 text-xs text-text-muted">{staticData.themeDescription}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch(toggleTheme())}
                className="shrink-0 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-primary hover:bg-bg-hover"
              >
                {staticData.themeModes[theme]}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-3">
                <Globe2 size={17} className="text-text-muted" />
                <div>
                  <p className="text-sm font-semibold text-text-primary">{staticData.languageLabel}</p>
                  <p className="mt-1 text-xs text-text-muted">{staticData.languageDescription}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch(toggleLanguage())}
                className="shrink-0 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-text-primary hover:bg-bg-hover"
              >
                {staticData.languageModes[language]}
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3 border-b border-border pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
              <Bell size={19} />
            </div>
            <div>
              <h2 className="font-bold text-text-primary">{staticData.notificationTitle}</h2>
              <p className="mt-1 text-xs text-text-muted">{staticData.notificationDescription}</p>
            </div>
          </div>
          <div className="mt-2 divide-y divide-border">
            {staticData.options.map((option) => (
              <div
                key={option.title}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="text-sm font-semibold text-text-primary">{option.title}</p>
                  <p className="mt-1 text-xs text-text-muted">{option.description}</p>
                </div>
                <span
                  aria-label={option.enabled ? staticData.enabled : staticData.disabled}
                  className={`relative h-6 w-11 shrink-0 rounded-full ${
                    option.enabled ? 'bg-primary' : 'bg-bg-active'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                      option.enabled ? 'end-1' : 'start-1'
                    }`}
                  />
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-bg-card p-5 sm:p-6 xl:col-span-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
              <Building2 size={19} />
            </div>
            <div>
              <h2 className="font-bold text-text-primary">{staticData.accountTitle}</h2>
              <p className="mt-1 text-xs text-text-muted">{staticData.accountDescription}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { label: staticData.hospitalLabel, value: staticData.accountName },
              { label: staticData.hospitalIdLabel, value: staticData.accountId },
              { label: staticData.planLabel, value: staticData.accountPlan },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-border bg-bg-secondary p-4">
                <p className="text-xs text-text-muted">{item.label}</p>
                <p className="mt-1.5 text-sm font-semibold text-text-primary">{item.value}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default Settings;
