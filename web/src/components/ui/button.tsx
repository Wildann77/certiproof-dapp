import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium leading-none whitespace-nowrap transition-all duration-150 ease-out select-none active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30 disabled:pointer-events-none disabled:bg-primary-disabled disabled:text-muted-ink disabled:active:scale-100 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-on-primary hover:bg-primary-active hover:text-white active:bg-primary-active active:text-white',
        destructive: 'bg-error text-destructive-foreground hover:bg-error/90 active:bg-error/90',
        secondary:
          'border border-border bg-surface text-ink hover:border-primary/40 hover:bg-surface-strong active:bg-surface-strong',
        outline:
          'border border-border bg-transparent text-ink hover:border-primary/45 hover:bg-surface-soft active:bg-surface',
        ghost: 'text-ink hover:bg-surface-soft active:bg-surface',
        link: 'min-h-0 px-0 py-0 text-accent underline-offset-4 hover:text-primary hover:underline active:scale-100',
      },
      size: {
        default: 'min-h-11 px-5 py-2.5',
        sm: 'min-h-9 px-3 py-2 text-xs',
        lg: 'min-h-12 px-6 py-3 text-[15px]',
        icon: 'size-11',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

function Button({
  className,
  variant,
  size,
  asChild = false,
  type = 'button',
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
