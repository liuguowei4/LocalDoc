export type Watermark = {
  text: string
  expires: string
  expiryLabel: string
  angle: number
  opacity: number
  size: number
  color: string
  spacing: number
}

// The preview and the flattened export use identical coordinates. Fit at
// least one full copy in the center, including when the label is long.
export function watermark(ctx: CanvasRenderingContext2D, settings: Watermark) {
  const label = settings.text.trim()
  if (!label) return
  const { width, height } = ctx.canvas
  const shortSide = Math.min(width, height)
  const diagonal = Math.hypot(width, height)
  const lines = settings.expires ? [label, settings.expiryLabel + ' ' + settings.expires] : [label]
  const face = '600 100px "Segoe UI", "Microsoft YaHei", sans-serif'
  ctx.save()
  ctx.font = face
  const textWidth = Math.max(...lines.map(line=>ctx.measureText(line).width),100)
  const scale = Math.min(shortSide * settings.size / 10000, shortSide * .88 / textWidth)
  const stepX = Math.max(textWidth * scale + shortSide * .105, shortSide * .3, diagonal / 64)
  const stepY = Math.max((lines.length + .6) * 124 * scale, settings.spacing * shortSide / 100, diagonal / 64)
  ctx.translate(width/2,height/2)
  ctx.rotate(settings.angle * Math.PI / 180)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = settings.color
  ctx.globalAlpha = settings.opacity / 100
  const rows = Math.ceil(diagonal / 2 / stepY)
  const cols = Math.ceil(diagonal / 2 / stepX)+1
  for(let row=-rows;row<=rows;row++){
    for(let col=-cols;col<=cols;col++){
      ctx.save()
      ctx.translate((col+(row%2)*.5)*stepX,row*stepY)
      ctx.scale(scale,scale)
      ctx.fillText(label,0,lines.length===2?-61:0)
      if(lines.length===2) {
        ctx.font = face.replace('100px','80px')
        ctx.fillText(lines[1],0,62)
      }
      ctx.restore()
    }
  }
  ctx.restore()
}
