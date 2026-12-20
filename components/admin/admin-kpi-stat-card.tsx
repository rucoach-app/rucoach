import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type AdminKpiStatTone = 'neutral' | 'primary' | 'success' | 'warning' | 'destructive'

const iconWell: Record<AdminKpiStatTone, string> = {
  neutral: 'border border-primary/25 bg-primary/12 text-primary',
  primary: 'border border-primary/25 bg-primary/12 text-primary',
  success: 'border border-success/25 bg-success/12 text-success',
  warning: 'border border-warning/25 bg-warning/12 text-warning',
  destructive: 'border border-destructive/25 bg-destructive/12 text-destructive',
}

type AdminKpiStatCardProps = {
  icon: LucideIcon
  label: string
  value: ReactNode
  /** Secondary line (e.g. “Pagos completados”) */
  description?: string
  tone?: AdminKpiStatTone
  badge?: ReactNode
  className?: string
  valueClassName?: string
}

/**
 * KPI tile: neutral card surface; icon in a rounded well.
 * - Default `tone="neutral"` for counts, money, and operational metrics (payments, routines, sessions).
 * - Use semantic tones only when the tile represents a **status bucket** users scan quickly
 *   (e.g. activo / vencido / suspendido). If two screens need different meanings, use **different
 *   icons** — avoid reusing the same glyph (e.g. Clock) with conflicting tones across views.
 */
export function AdminKpiStatCard({
  icon: Icon,
  label,
  value,
  description,
  tone = 'neutral',
  badge,
  className,
  valueClassName,
}: AdminKpiStatCardProps) {
  return (
    <Card
      className={cn(
        'py-0 gap-0 min-w-0 overflow-hidden rounded-3xl border-border/80 bg-card shadow-sm transition-all hover:border-primary/35',
        className,
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
        <div
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-xl [&_svg]:size-4 [&_svg]:shrink-0',
            iconWell[tone],
          )}
          aria-hidden
        >
          <Icon />
        </div>
        {badge ? <div className="min-w-0 text-right">{badge}</div> : null}
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-1 p-3.5 pt-1 sm:p-4 sm:pt-1">
        <p
          className={cn(
            'truncate text-[clamp(1.125rem,5vw,1.625rem)] font-black leading-tight tabular-nums tracking-tight sm:text-3xl',
            valueClassName,
          )}
        >
          {value}
        </p>
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        {description ? (
          <p className="text-xs text-muted-foreground/85">{description}</p>
        ) : null}
      </CardContent>
    </Card>
  )
}
