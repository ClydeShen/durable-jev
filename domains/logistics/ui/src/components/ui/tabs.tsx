import {
  Tabs as SdkTabs,
  TabsList as SdkTabsList,
  TabsPanel as SdkTabsPanel,
  TabsTab as SdkTabsTab,
} from '@ui-sdk/react/tabs'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

export const Tabs = SdkTabs
export const TabsContent = SdkTabsPanel

export function TabsList({ className, ...props }: ComponentProps<typeof SdkTabsList>) {
  return (
    <SdkTabsList
      {...props}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-1',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof SdkTabsTab>) {
  return (
    <SdkTabsTab
      {...props}
      className={cn(
        'inline-flex min-h-7 cursor-pointer items-center justify-center rounded-md px-3 py-1 text-xs font-medium text-muted-foreground transition-colors duration-150',
        'hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-selected:bg-card aria-selected:text-foreground aria-selected:shadow-xs',
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}
