import { Eye, PencilLine } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';

function DataTable({
  columns,
  rows,
  emptyState,
  actions,
  onView,
  onEdit,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-start">
        <thead>
          <tr className="border-b border-border text-xs font-semibold uppercase tracking-wide text-text-muted">
            {columns.map((column) => (
              <th key={column.key} scope="col" className="px-4 py-3 text-start">
                {column.label}
              </th>
            ))}
            {actions && (
              <th scope="col" className="px-4 py-3 text-end">
                {actions.label}
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.id} className="text-sm text-text-secondary">
              {columns.map((column, index) => {
                const value = row[column.key];

                return (
                  <td
                    key={column.key}
                    className={`px-4 py-4 ${index === 0 ? 'font-semibold text-text-primary' : ''}`}
                  >
                    {value && typeof value === 'object' && 'key' in value ? (
                      <StatusBadge status={value} />
                    ) : (
                      value || '—'
                    )}
                  </td>
                );
              })}
              {actions && (
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      aria-label={`${actions.view} ${row.id}`}
                      onClick={() => onView(row)}
                      className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-bg-surface px-2.5 text-xs font-semibold text-text-secondary hover:border-primary/40 hover:text-primary"
                    >
                      <Eye size={15} />
                      <span className="hidden sm:inline">{actions.view}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${actions.edit} ${row.id}`}
                      onClick={() => onEdit(row)}
                      className="flex h-9 items-center gap-1.5 rounded-lg border border-border bg-bg-surface px-2.5 text-xs font-semibold text-text-secondary hover:border-primary/40 hover:text-primary"
                    >
                      <PencilLine size={15} />
                      <span className="hidden sm:inline">{actions.edit}</span>
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={columns.length + (actions ? 1 : 0)}
                className="px-4 py-12 text-center text-sm text-text-muted"
              >
                {emptyState}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
