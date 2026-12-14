import { Tooltip, TooltipArrow, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip'
import { Icon } from './icon'

export function InfoTooltip({ label, description }: { label: string; description: string }) {
  return (
    <Tooltip delay={150}>
      <TooltipTrigger
        type="button"
        aria-label={label}
        className="inline-flex size-6 cursor-help items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Icon name="info" className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent
        sideOffset={6}
        className="z-50 max-w-xs rounded-md border border-border bg-popover px-3 py-2 text-xs leading-relaxed text-popover-foreground shadow-md"
      >
        <TooltipArrow className="fill-popover" />
        <p className="font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-muted-foreground">{description}</p>
      </TooltipContent>
    </Tooltip>
  )
}
