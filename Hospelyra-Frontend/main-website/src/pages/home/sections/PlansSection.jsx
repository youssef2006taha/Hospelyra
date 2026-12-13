import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listActivePlans } from '../../../api/plans.api.js';

function PlansSection({ data, featureTranslations }) {
  const [plans, setPlans] = useState([]);
  const [status, setStatus] = useState('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listActivePlans({ signal: controller.signal })
      .then((response) => {
        if (response?.success !== true || !Array.isArray(response.data?.plans)) {
          throw new Error('Unexpected plans response');
        }

        setPlans(response.data.plans);
        setStatus(response.data.plans.length > 0 ? 'ready' : 'empty');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('error');
        }
      });

    return () => controller.abort();
  }, [retryCount]);

  const formatPrice = (price) => (
    typeof price === 'number' && Number.isFinite(price)
      ? new Intl.NumberFormat(data.numberLocale).format(price)
      : null
  );

  const getDurationUnit = (unit, duration) => {
    const pluralCategory = new Intl.PluralRules(data.numberLocale).select(duration);
    return data.durationUnits[unit]?.[pluralCategory] || unit;
  };

  return (
    <section className="bg-bg-secondary py-section-padding">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{data.eyebrow}</p>
          <h2 className="mt-4 text-3xl font-black text-text-main md:text-4xl">{data.title}</h2>
        </div>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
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

          {status === 'ready' && plans.map((plan, index) => {
            const price = formatPrice(plan.price);
            const features = Array.isArray(plan.features) ? plan.features : [];
            const durationIsValid = Number.isFinite(plan.duration) && typeof plan.durationUnit === 'string';

            return (
              <div
                key={plan._id || `${plan.name || 'plan'}-${index}`}
                className="relative rounded-[28px] border border-text-light/10 bg-bg-surface p-8 transition hover:-translate-y-1 hover:shadow-xl"
              >
                <h3 className="text-2xl font-black text-text-main">{plan.name || data.unnamedPlan}</h3>
                {plan.description && (
                  <p className="mt-4 text-base leading-7 text-text-muted">{plan.description}</p>
                )}

                {price !== null && (
                  <div className="mt-8">
                    <span className="text-sm font-medium text-text-muted">{data.priceLabel}</span>
                    <p className="mt-1 text-4xl font-black text-text-main">{price}</p>
                  </div>
                )}

                {durationIsValid && (
                  <p className="mt-3 text-sm text-text-muted">
                    {data.durationLabel}: {new Intl.NumberFormat(data.numberLocale).format(plan.duration)}{' '}
                    {getDurationUnit(plan.durationUnit, plan.duration)}
                  </p>
                )}

                {features.length > 0 && (
                  <ul className="mt-8 space-y-3 text-sm text-text-main">
                    {features.map((featureKey, featureIndex) => (
                      <li key={`${featureKey}-${featureIndex}`} className="flex items-center gap-3">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">✓</span>
                        {featureTranslations[featureKey]?.name || featureKey || data.unnamedFeature}
                      </li>
                    ))}
                  </ul>
                )}

                <Link
                  to="/register"
                  className="mt-8 block w-full rounded-full bg-bg-main px-5 py-3 text-center text-sm font-semibold text-text-main transition hover:bg-bg-layout"
                >
                  {data.applicationLabel}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default PlansSection;