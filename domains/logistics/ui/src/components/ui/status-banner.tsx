import { Button } from './button'
import { Icon } from './icon'

export function StatusBanner({
  error,
  success,
  onDismiss,
}: {
  error?: string
  success?: string
  onDismiss(): void
}) {
  if (!error && !success) return null
  const isError = Boolean(error)
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={
        isError
          ? 'flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive-surface px-4 py-2.5 text-sm text-destructive-text transition-opacity duration-150'
          : 'flex items-center justify-between gap-3 rounded-md border border-success/30 bg-success-surface px-4 py-2.5 text-sm text-success-text transition-opacity duration-150'
      }
    >
      <div className="flex items-center gap-2.5">
        <Icon name={isError ? 'alert' : 'check'} className="size-4" />
        <span>{error ?? success}</span>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Dismiss message"
        onClick={onDismiss}
      >
        <Icon name="x" className="size-3.5" />
      </Button>
    </div>
  )
}
