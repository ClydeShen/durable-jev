import {
  Menu as SdkMenu,
  MenuContent as SdkMenuContent,
  MenuItem as SdkMenuItem,
  MenuSeparator as SdkMenuSeparator,
  MenuTrigger as SdkMenuTrigger,
} from '@ui-sdk/react/menu'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

export const Menu = SdkMenu
export const MenuTrigger = SdkMenuTrigger

export function MenuContent({ className, ...props }: ComponentProps<typeof SdkMenuContent>) {
  return (
    <SdkMenuContent
      sideOffset={6}
      {...props}
      className={cn(
        'z-50 min-w-56 rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function MenuItem({ className, ...props }: ComponentProps<typeof SdkMenuItem>) {
  return (
    <SdkMenuItem
      {...props}
      className={cn(
        'flex min-h-8 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm outline-none transition-colors duration-100',
        'data-[highlighted]:bg-muted data-[destructive]:text-destructive-text',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function MenuSeparator({ className, ...props }: ComponentProps<typeof SdkMenuSeparator>) {
  return (
    <SdkMenuSeparator
      {...props}
      className={cn('my-1 h-px bg-border', typeof className === 'string' ? className : undefined)}
    />
  )
}
