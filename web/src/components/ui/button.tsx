import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md text-sm font-medium leading-none whitespace-nowrap transition-colors select-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:pointer-events-none disabled:bg-primary-disabled disabled:text-muted-ink [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-on-primary hover:bg-primary-active active:bg-primary-active',
        destructive: 'bg-error text-on-primary hover:bg-error/90 active:bg-error/90',
        secondary:
          'border border-border bg-canvas text-ink hover:bg-surface-soft active:bg-surface',
        outline:
          'border border-border bg-transparent text-ink hover:bg-surface-soft active:bg-surface',
        ghost: 'text-ink hover:bg-surface-soft active:bg-surface',
        link: 'min-h-0 px-0 py-0 text-primary underline-offset-4 hover:text-primary-active hover:underline',
      },
      size: {
        default: 'min-h-11 px-[18px] py-2.5',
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
