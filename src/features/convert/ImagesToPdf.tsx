import { useEffect, useReducer, useState } from 'react'
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Download, GripVertical, Images, LoaderCircle, Plus, RotateCw, Trash2, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { t, useI18n } from '@/lib/i18n'
import { formatBytes } from '@/lib/files'
import { cn } from '@/lib/utils'
import { editPages, newPages, type PageRef } from '../pdf/pages'
import { imagesToPdf, outputStem, placeImage, readPicture, type Layout, type ConvertProps } from './conversion'
import { barClass, inputClass, panelClass, Quality, useBlobUrl, useExport } from './controls'

type Picture = Awaited<ReturnType<typeof readPicture>>
type CardProps = {
  picture: Picture
  page: PageRef
  position: number
  name: string
  layout: Layout
  disabled: boolean
  onRotate: () => void
  onDelete: () => void
}

function Card({ picture, page, position, name, layout, disabled, onRotate, onDelete }: CardProps) {
  const sortable = useSortable({ id: page.id, disabled })
  const url = useBlobUrl(picture.blob)
  const quarter = page.turn % 180 !== 0
  const { width, height, image } = quarter
    ? placeImage(picture.height, picture.width, layout)
    : placeImage(picture.width, picture.height, layout)
  // The rotated rectangle is centered, so the preview only needs its size and angle.
  const previewWidth = (quarter ? image.height : image.width) / width * 100
  const previewHeight = (quarter ? image.width : image.height) / height * 100
  const rotate = t(`旋转第 ${position} 张图片`, `Rotate image ${position}`)
  const remove = t(`移除第 ${position} 张图片`, `Remove image ${position}`)
  return (
    <article ref={sortable.setNodeRef}
      className={cn('relative min-w-0 rounded-xl border bg-card p-1.5 shadow-xs select-none hover:border-primary/50',
        sortable.isDragging && 'z-30 border-primary shadow-lg ring-2 ring-primary/25')}
      style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}>
      <button ref={sortable.setActivatorNodeRef} {...sortable.attributes} {...sortable.listeners}
        className="relative grid aspect-square w-full cursor-grab place-items-center rounded-lg bg-muted p-4 active:cursor-grabbing"
        aria-label={t(`拖动第 ${position} 张图片排序`, `Drag image ${position} to reorder`)}
        aria-roledescription={t('可排序的图片', 'Sortable image')}>
        <span className="relative block overflow-hidden bg-white shadow-sm"
          style={{ width: width >= height ? '100%' : 'auto', height: height > width ? '100%' : 'auto', aspectRatio: width / height }}>
          <img src={url} alt={name} draggable={false}
            className="pointer-events-none absolute top-1/2 left-1/2 max-w-none"
            style={{ width: previewWidth + '%', height: previewHeight + '%', transform: `translate(-50%, -50%) rotate(${page.turn}deg)` }}/>
        </span>
        <span className="absolute top-1.5 left-1.5 min-w-5 rounded-md bg-card px-1 text-xs leading-5 font-semibold shadow-sm">{position}</span>
        <GripVertical className="absolute top-2 right-1 size-4 text-muted-foreground"/>
      </button>
      <p className="truncate px-1.5 pt-2 text-xs" title={name}>{name}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between text-xs text-muted-foreground">
        <span className="ml-1.5 tabular-nums">{quarter ? picture.height : picture.width} × {quarter ? picture.width : picture.height}</span>
        <div className="ml-auto flex">
          <Button size="icon-sm" variant="ghost" onClick={onRotate} disabled={disabled} aria-label={rotate} title={rotate}><RotateCw/></Button>
          <Button size="icon-sm" variant="ghost" onClick={onDelete} disabled={disabled} aria-label={remove} title={remove} className="hover:bg-destructive/10 hover:text-destructive"><Trash2/></Button>
        </div>
      </div>
    </article>
  )
}

export default function ImagesToPdf({ files, onAdd, onReset }: ConvertProps) {
  useI18n()
  const [pictures, setPictures] = useState<(Picture | null)[]>([])
  const [{ pages, undo }, edit] = useReducer(editPages, { pages: [], undo: [] })
  const [paper, setPaper] = useState<Layout['paper']>('A4')
  const [orientation, setOrientation] = useState<Layout['orientation']>('auto')
  const [margin, setMargin] = useState(10)
  const [quality, setQuality] = useState(92)
  const { run, actions, busy } = useExport('toPdf')
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const index = pictures.length
  const next = files[index]
  const failed = files.filter((_, i) => pictures[i] === null)

  useEffect(() => {
    if (!next) return
    let active = true
    readPicture(next, 0, 88, true).then(picture => {
      if (!active) return
      setPictures(old => [...old, picture])
      edit({ type: 'append', pages: newPages(index, 1) })
    }).catch(() => { if (active) setPictures(old => [...old, null]) })
    return () => { active = false }
  }, [index, next])

  const layout = { paper, orientation, margin }
  const originals = pages.map(page => files[page.source])
  const bytes = originals.reduce((sum, file) => sum + file.size, 0)
  const save = () => run(originals, pages.length, async (signal, tick) => ({
    blob: await imagesToPdf(files, pages, layout, quality, signal, tick),
    filename: (pages.length === 1 ? outputStem(originals[0].name) : 'LocalDoc-' + t('图片', 'images')) + '.pdf',
  }))
  const position = (id: string | number) => pages.findIndex(page => page.id === id) + 1
  const cancelMove = t('已取消移动', 'Move canceled.')
  return <section className="space-y-5" aria-label={t('图片排版', 'Image layout')}>
    <div className={barClass}>
      <div role="status" className="flex items-center gap-2 text-sm font-medium">
        {next ? <><LoaderCircle className="size-4 animate-spin text-primary"/>{t(`正在读取 ${index + 1} / ${files.length}`, `Reading ${index + 1} / ${files.length}`)}</>
          : <><Images className="size-4 text-primary"/>
            {t(`共 ${pages.length} 页`, pages.length === 1 ? '1 page' : `${pages.length} pages`)}
            <span className="text-xs text-muted-foreground">{formatBytes(bytes)}</span></>}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" onClick={() => edit({ type: 'undo' })} disabled={!undo.length || busy}><Undo2/>{t('撤销', 'Undo')}</Button>
        <Button size="sm" variant="ghost" onClick={onReset} disabled={busy} className="text-muted-foreground hover:text-destructive"><Trash2/>{t('清空', 'Clear')}</Button>
        <Button size="sm" variant="outline" onClick={onAdd} disabled={busy}><Plus/>{t('添加图片', 'Add images')}</Button>
      </div>
    </div>
    {!!failed.length && <div className="rounded-lg bg-amber-500/10 p-3 text-sm break-all text-amber-800 dark:text-amber-300" role="alert">
      {t('已跳过损坏、格式不支持或超限的图片（最多 4000 万像素，长边 16384 像素）', 'Skipped damaged, unsupported or oversized images (40 MP and 16,384 px per side maximum)')}
      <p className="mt-1">{failed.map(f => f.name).join(' · ')}</p>
    </div>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
          if (!busy && over) edit({ type: 'move', from: String(active.id), to: String(over.id) })
        }} accessibility={{
          screenReaderInstructions: { draggable: t('按空格键选择图片，用方向键移动，再按空格键放下。', 'Press Space to pick up an image, use arrow keys to move, then press Space to drop.') },
          announcements: {
            onDragStart: ({ active }) => t(`已选中第 ${position(active.id)} 张图片`, `Picked up image ${position(active.id)}.`),
            onDragOver: ({ over }) => over ? t(`移至第 ${position(over.id)} 页`, `Moving to page ${position(over.id)}.`) : undefined,
            onDragEnd: ({ over }) => over ? t(`已放至第 ${position(over.id)} 页`, `Dropped on page ${position(over.id)}.`) : cancelMove,
            onDragCancel: () => cancelMove,
          },
        }}>
          <SortableContext items={pages} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(135px,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] sm:gap-4">
              {pages.map((page, i) => <Card key={page.id} page={page} position={i + 1} picture={pictures[page.source]!}
                layout={layout} disabled={busy} name={files[page.source].name}
                onRotate={() => edit({ type: 'rotate', id: page.id })} onDelete={() => edit({ type: 'delete', id: page.id })}/>)}
            </div>
          </SortableContext>
        </DndContext>
        {!pages.length && !next && <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          {t('请添加图片或撤销删除。', 'Add images or undo a deletion.')}
        </p>}
      </div>
      <aside className={cn(panelClass, 'lg:sticky lg:top-22')}>
        <fieldset className="min-w-0 space-y-4 text-sm font-medium" disabled={busy}>
          <label className="block">{t('页面尺寸', 'Page size')}
            <select className={inputClass} value={paper} onChange={e => setPaper(e.target.value as Layout['paper'])}>
              <option value="A4">A4</option><option value="Letter">Letter</option>
              <option value="image">{t('适应图片', 'Fit to image')}</option>
            </select>
          </label>
          {paper !== 'image' && <label className="block">{t('页面方向', 'Orientation')}
            <select className={inputClass} value={orientation} onChange={e => setOrientation(e.target.value as Layout['orientation'])}>
              <option value="auto">{t('跟随每张图片', 'Match each image')}</option>
              <option value="portrait">{t('纵向', 'Portrait')}</option><option value="landscape">{t('横向', 'Landscape')}</option>
            </select>
          </label>}
          <label className="block">{t('页边距', 'Margins')}
            <select className={inputClass} value={margin} onChange={e => setMargin(Number(e.target.value))}>
              {[0, 5, 10, 20].map(mm => <option key={mm} value={mm}>{mm} mm</option>)}
            </select>
          </label>
          <Quality value={quality} change={setQuality}/>
        </fieldset>
        <p className="text-xs leading-5 text-muted-foreground">{t(
          '每张图片占一页，可拖动排序。导出时按比例放入页面，转为 JPG，透明区域填白，动图只取首帧。',
          'Drag to reorder. Each page fits one JPG without cropping. Transparency becomes white. Animations use the first frame.',
        )}</p>
        {actions(<Button disabled={!!next || !pages.length} onClick={save} className="w-full"><Download/>{t('导出 PDF', 'Export PDF')}</Button>)}
      </aside>
    </div>
  </section>
}
