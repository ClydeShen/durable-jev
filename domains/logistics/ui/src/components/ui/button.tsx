import { Button as SdkButton, type ButtonProps as SdkButtonProps } from '@ui-sdk/react/button'
import { cn } from '../../lib/cn'

type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'outline' | 'ghost' | 'destructive'
type ButtonSize = 'sm' | 'md' | 'icon'

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-muted',
  accent: 'bg-accent text-accent-foreground hover:opacity-90',
  outline: 'border border-input bg-card text-foreground hover:bg-muted',
  ghost: 'text-foreground hover:bg-muted',
  destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-7 px-2.5 py-1 text-xs gap-1.5',
  md: 'min-h-9 px-3.5 py-1.5 text-sm gap-2',
  icon: 'size-8 p-0',
}

export interface ButtonProps extends SdkButtonProps {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'primary', size = 'md', className, ...props }: ButtonProps) {
  return (
    <SdkButton
      {...props}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md font-medium transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
        variantClasses[variant],
        sizeClasses[size],
        typeof className === 'string' ? className : undefined,
      )}
    />
  )
}
