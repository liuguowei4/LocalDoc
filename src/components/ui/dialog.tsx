import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { ComponentProps } from 'react'
import { useI18n } from '@/lib/i18n'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTitle = DialogPrimitive.Title
export const DialogDescription = DialogPrimitive.Description
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close
export function DialogContent({ children, className, ...props }: ComponentProps<typeof DialogPrimitive.Content>) {
  const { t } = useI18n()
  return <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[3px]" />
    <DialogPrimitive.Content className={cn("fixed top-1/2 left-1/2 z-50 w-[min(92vw,470px)] max-h-[90dvh] -translate-1/2 space-y-5 overflow-y-auto rounded-2xl border bg-card p-6 text-sm text-foreground shadow-xl", className)} {...props}>
      {children}
      <DialogPrimitive.Close aria-label={t('关闭','Close')} className="absolute right-4 top-4 rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={18}/></DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
}
