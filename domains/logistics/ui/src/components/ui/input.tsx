import { Input as SdkInput } from '@ui-sdk/react/input'
import { Label as SdkLabel } from '@ui-sdk/react/label'
import { Textarea as SdkTextarea } from '@ui-sdk/react/textarea'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

export function Input({ className, ...props }: ComponentProps<typeof SdkInput>) {
  return (
    <SdkInput
      {...props}
      className={cn(
        'min-h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground transition-colors duration-150',
        'placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function Textarea({ className, ...props }: ComponentProps<typeof SdkTextarea>) {
  return (
    <SdkTextarea
      {...props}
      className={cn(
        'min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground transition-colors duration-150',
        'placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function Label({ className, ...props }: ComponentProps<typeof SdkLabel>) {
  return (
    <SdkLabel
      {...props}
      className={cn(
        'text-xs font-medium tracking-wide text-muted-foreground',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}
