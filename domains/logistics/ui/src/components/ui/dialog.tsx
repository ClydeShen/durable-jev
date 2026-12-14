import {
  Dialog as SdkDialog,
  DialogBackdrop as SdkDialogBackdrop,
  DialogClose as SdkDialogClose,
  DialogContent as SdkDialogContent,
  DialogDescription as SdkDialogDescription,
  DialogTitle as SdkDialogTitle,
  DialogTrigger as SdkDialogTrigger,
} from '@ui-sdk/react/dialog'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export const Dialog = SdkDialog
export const DialogTrigger = SdkDialogTrigger

export function DialogContent({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof SdkDialogContent>, 'className'> & {
  className?: string
  children?: ReactNode
}) {
  return (
    <>
      <SdkDialogBackdrop className="fixed inset-0 z-40 bg-foreground/30 backdrop-blur-[1px] transition-opacity duration-150" />
      <SdkDialogContent
        {...props}
        className={cn(
          'fixed top-1/2 left-1/2 z-50 w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-border bg-card p-6 text-card-foreground shadow-xl transition-all duration-150',
          className,
        )}
      >
        {children}
      </SdkDialogContent>
    </>
  )
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof SdkDialogTitle>) {
  return (
    <SdkDialogTitle
      {...props}
      className={cn(
        'text-base font-semibold text-foreground',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof SdkDialogDescription>) {
  return (
    <SdkDialogDescription
      {...props}
      className={cn(
        'mt-1.5 text-sm text-muted-foreground',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function DialogClose({ className, ...props }: ComponentProps<typeof SdkDialogClose>) {
  return (
    <SdkDialogClose
      {...props}
      className={cn(
        'inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-input bg-card px-3.5 py-1.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}
