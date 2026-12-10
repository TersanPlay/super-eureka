import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

const toneStyles = {
  primary: 'bg-[#e8f2ee] text-[#0f766e]',
  success: 'bg-[#edf3ec] text-[#456a4e]',
  info: 'bg-[#eaf0f4] text-[#54748e]',
  warning: 'bg-[#f6eddd] text-[#a16c1e]',
  neutral: 'bg-[#f0f2ef] text-[#66716e]',
};

export function StatCard({
  label,
  title,
  value,
  icon: Icon,
  tone = 'primary',
  helper,
  className,
}) {
  return (
    <Card className={cn('dashboard-stat flex-row items-center justify-between gap-4 p-5 sm:p-6', className)}>
      <div className="min-w-0">
        <p className="text-sm font-medium text-[#66716e]">{label || title}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#193b3a]">{value}</p>
        {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
      </div>
      {Icon && (
        <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', toneStyles[tone] || toneStyles.primary)}>
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
    </Card>
  );
}
