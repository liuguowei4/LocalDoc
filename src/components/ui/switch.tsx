import * as SwitchPrimitive from '@radix-ui/react-switch'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Switch({className, ...props}: ComponentProps<typeof SwitchPrimitive.Root>) {
  return <SwitchPrimitive.Root className={cn('flex h-6 w-10 shrink-0 items-center rounded-full bg-muted-foreground/45 transition-colors data-[state=checked]:bg-primary', className)} {...props}>
    <SwitchPrimitive.Thumb className="size-5 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[18px]"/>
  </SwitchPrimitive.Root>
}
