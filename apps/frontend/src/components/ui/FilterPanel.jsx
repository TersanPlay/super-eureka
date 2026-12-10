'use client';

import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

export function FilterPanel({
  title = 'Filtros',
  description,
  count,
  onClear,
  clearLabel = 'Limpar filtros',
  children,
  className,
  contentClassName,
}) {
  return (
    <Card className={cn('gap-4 p-5 sm:p-6', className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#193b3a]">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {count !== undefined && count !== null && (
            <span className="rounded-full border border-[#dbe5e1] bg-[#f4f7f5] px-2.5 py-1 text-xs font-medium text-[#52615b]">
              {count}
            </span>
          )}
          {onClear && (
            <Button type="button" variant="ghost" size="sm" icon={RotateCcw} onClick={onClear}>
              {clearLabel}
            </Button>
          )}
        </div>
      </div>
      <div className={cn('grid grid-cols-1 gap-4 md:grid-cols-2', contentClassName)}>
        {children}
      </div>
    </Card>
  );
}
