import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type BadgeVariant =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'border-border bg-secondary text-secondary-foreground',
  primary: 'border-role-border bg-role-surface text-role-text',
  accent: 'border-accent/30 bg-accent text-accent-foreground',
  success: 'border-success/30 bg-success-surface text-success-text',
  warning: 'border-warning/30 bg-warning-surface text-warning-text',
  destructive: 'border-destructive/30 bg-destructive-surface text-destructive-text',
  info: 'border-info/30 bg-info-surface text-info-text',
}

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight',
        variantClasses[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
