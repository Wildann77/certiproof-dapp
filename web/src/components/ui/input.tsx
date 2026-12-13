import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex min-h-11 w-full rounded-md border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink transition-[border-color,box-shadow] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-ink focus-visible:border-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:bg-surface-soft disabled:opacity-60 aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/20',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
