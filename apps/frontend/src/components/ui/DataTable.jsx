'use client';

import { classNames } from '@/lib/utils';
import { EmptyState } from './EmptyState';
import { LoadingSpinner } from './LoadingSpinner';
import { FileX } from 'lucide-react';

export function DataTable({ columns, data, onRowClick, selectedRowId = null, rowInteractionClassName = 'hover:bg-gray-50 active:bg-gray-100', selectedRowClassName = 'bg-primary/10 hover:bg-primary/10', emptyMessage = 'Nenhum registro encontrado', loading = false }) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon={FileX}
        title="Nenhum dado disponível"
        description={emptyMessage}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={classNames(
                  'px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider',
                  col.className
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {data.map((row, rowIndex) => (
            <tr
              key={row.id ?? rowIndex}
              onClick={() => onRowClick?.(row)}
              onKeyDown={(event) => {
                if (!onRowClick || (event.key !== 'Enter' && event.key !== ' ')) return;
                event.preventDefault();
                onRowClick(row);
              }}
              tabIndex={onRowClick ? 0 : undefined}
              aria-selected={onRowClick ? row.id === selectedRowId : undefined}
              className={classNames(
                'transition-colors',
                onRowClick && classNames('cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary', rowInteractionClassName),
                onRowClick && row.id === selectedRowId && selectedRowClassName
              )}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={classNames(
                    'px-6 py-4 whitespace-nowrap text-sm text-gray-700',
                    col.className
                  )}
                >
                  {col.render ? col.render(row[col.key], row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
