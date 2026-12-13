import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

function StatCard({ stat, icon: Icon }) {
  const TrendIcon =
    stat.direction === 'up'
      ? ArrowUpRight
      : stat.direction === 'down'
        ? ArrowDownRight
        : Minus;

  return (
    <article className="rounded-2xl border border-border bg-bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
          <Icon size={19} strokeWidth={2} />
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
            stat.direction === 'up'
              ? 'bg-success/10 text-success'
              : 'bg-bg-hover text-text-muted'
          }`}
        >
          <TrendIcon size={13} />
          {stat.change}
        </span>
      </div>
      <p className="mt-5 text-2xl font-black tracking-tight text-text-primary sm:text-3xl">
        {stat.value}
      </p>
      <p className="mt-1 text-sm text-text-secondary">{stat.label}</p>
    </article>
  );
}

export default StatCard;
