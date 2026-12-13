import { Construction } from 'lucide-react';
import PageHeading from './PageHeading.jsx';

function ModulePlaceholder({ staticData }) {
  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={staticData.eyebrow}
        title={staticData.title}
        subtitle={staticData.subtitle}
      />
      <section className="flex items-start gap-4 rounded-2xl border border-border bg-bg-card p-5 sm:p-6" role="status">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bg-secondary text-text-muted">
          <Construction size={19} />
        </div>
        <p className="text-sm leading-6 text-text-secondary">{staticData.message}</p>
      </section>
    </div>
  );
}

export default ModulePlaceholder;
