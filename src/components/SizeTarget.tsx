import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/lib/i18n'
import { targetBytes, type SizeInput } from '@/lib/sizeTarget'
import { cn } from '@/lib/utils'

type Props = {
  enabled: boolean
  disabled: boolean
  value: SizeInput
  onToggle: (enabled: boolean) => void
  onChange: (value: SizeInput) => void
  label: string
}

const presets: SizeInput[] = [
  { amount: '100', unit: 'KB' }, { amount: '200', unit: 'KB' }, { amount: '500', unit: 'KB' },
  { amount: '1', unit: 'MB' }, { amount: '2', unit: 'MB' },
]

export function SizeTarget({ enabled, disabled, value, onToggle, onChange, label }: Props) {
  const { t } = useI18n()
  const id = useId()
  const bytes = targetBytes(value)
  const title = t('指定大小', 'Target size')
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap font-medium">
        <Switch aria-label={title} checked={enabled} disabled={disabled} onCheckedChange={onToggle} />
        {title}
      </label>
      {enabled && <>
        <div className="flex flex-wrap gap-1" role="group" aria-label={t('常用大小', 'Size presets')}>
          {presets.map(preset => {
            const active = targetBytes(preset) === bytes
            return (
              <Button key={preset.amount + preset.unit} variant="ghost" size="xs" disabled={disabled}
                aria-pressed={active} onClick={() => onChange(preset)}
                className={cn('bg-muted text-muted-foreground', active && 'bg-accent text-primary ring-1 ring-primary/40')}>
                {preset.amount} {preset.unit}
              </Button>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-xs text-muted-foreground">{label}</label>
          <div className="flex items-center rounded-lg border bg-background text-sm">
            <input id={id} className="h-8 w-24 rounded-l-lg bg-transparent px-2 tabular-nums"
              type="number" min={value.unit === 'KB' ? 1 : 1 / 1024} max={value.unit === 'KB' ? 1048576 : 1024}
              inputMode="decimal" step="any" value={value.amount} disabled={disabled}
              aria-label={t('目标大小', 'Size limit')} aria-invalid={!bytes}
              aria-describedby={!bytes ? id + '-error' : undefined}
              onChange={event => onChange({ ...value, amount: event.currentTarget.value })} />
            <select className="h-8 rounded-r-lg border-l bg-background px-1.5 text-xs"
              aria-label={t('大小单位', 'Size unit')} value={value.unit} disabled={disabled}
              onChange={event => onChange({ ...value, unit: event.currentTarget.value as SizeInput['unit'] })}>
              <option>KB</option><option>MB</option>
            </select>
          </div>
        </div>
        {!bytes && <p role="alert" id={id + '-error'} className="text-xs text-destructive">
          {t('请填写 1 KB 至 1024 MB 的大小。', 'Enter a size from 1 KB to 1024 MB.')}
        </p>}
      </>}
    </div>
  )
}
