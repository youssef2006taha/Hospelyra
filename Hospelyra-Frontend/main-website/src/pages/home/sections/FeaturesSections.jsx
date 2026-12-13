import { Activity, BellRing, CalendarCheck2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listFeatures } from '../../../api/features.api.js';

const icons = [CalendarCheck2, Activity, BellRing];

function FeaturesSections({ data }) {
  const [features, setFeatures] = useState([]);
  const [status, setStatus] = useState('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listFeatures({ signal: controller.signal })
      .then((response) => {
        if (response?.success !== true || !Array.isArray(response.data?.features)) {
          throw new Error('Unexpected features response');
        }

        setFeatures(response.data.features);
        setStatus(response.data.features.length > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, [retryCount]);

  return (
    <section id="features" className="scroll-mt-24 bg-bg-secondary py-section-padding">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{data.eyebrow}</p>
          <h2 className="mt-4 text-3xl font-black text-text-main md:text-4xl">{data.title}</h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {status === 'loading' && (
            <p className="col-span-full text-center text-text-muted" role="status">{data.loading}</p>
          )}

          {status === 'empty' && (
            <p className="col-span-full text-center text-text-muted">{data.empty}</p>
          )}

          {status === 'error' && (
            <div className="col-span-full text-center" role="alert">
              <p className="text-text-muted">{data.error}</p>
              <button
                type="button"
                className="mt-4 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-text-inverse transition hover:bg-primary-hover"
                onClick={() => {
                  setStatus('loading');
                  setRetryCount((count) => count + 1);
                }}
              >
                {data.retry}
              </button>
            </div>
          )}

          {status === 'ready' && features.map((feature, index) => {
            const Icon = icons[index % icons.length];
            const translation = data.translations[feature.key];
            const title = translation?.name || feature.displayName || feature.key || data.unnamedFeature;
            const description = translation?.description || feature.description;

            return (
              <div key={feature.key || `${title}-${index}`} className="rounded-[28px] border border-text-light/10 bg-bg-surface p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-light text-primary">
                  <Icon size={26} />
                </div>
                <h3 className="mt-6 text-xl font-bold text-text-main">{title}</h3>
                {description && <p className="mt-3 text-base leading-7 text-text-muted">{description}</p>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default FeaturesSections;