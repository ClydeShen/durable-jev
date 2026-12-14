import { Toast, ToastClose, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/react/toast'
import { Icon } from './icon'

export function ToastViewport() {
  return (
    <ToastRegion
      side="bottom"
      align="end"
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
    >
      {(entry) => (
        <Toast
          className={
            entry.type === 'error'
              ? 'flex items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-surface p-3.5 text-sm text-destructive-text shadow-lg'
              : 'flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-3.5 text-sm text-card-foreground shadow-lg'
          }
        >
          <div className="min-w-0 flex-1">
            <ToastTitle className="font-medium" />
            <ToastDescription className="mt-0.5 text-xs text-muted-foreground" />
          </div>
          <ToastClose
            aria-label="Close notification"
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground"
          >
            <Icon name="x" className="size-3.5" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  )
}
