import { getLocale, t } from './i18n'
import type { Tool } from './history'

async function picture(i: number) {
  const filename = t(['晴空','晚霞','晨雾'][i],['Clear sky','Sunset','Morning mist'][i])+'.png'
  const c = document.createElement('canvas')
  c.width=1440
  c.height=960
  const ctx = c.getContext('2d')!
  const sky = ctx.createLinearGradient(0,0,0,760)
  const colors = [['#4287ee','#fff0db','#2f56ad'],['#8773ef','#ffd9ee','#6e38aa'],['#159dab','#f5ffdf','#00516f']][i]
  sky.addColorStop(0,colors[0])
  sky.addColorStop(1,colors[1])
  ctx.fillStyle=sky
  ctx.fillRect(0,0,c.width,c.height)
  ctx.fillStyle='#fff8cf'
  ctx.beginPath()
  ctx.arc(900-150*i,335,125,0,2*Math.PI)
  ctx.fill()
  for(let j=0;j<7;j++){
    ctx.beginPath()
    ctx.moveTo(0,960)
    for(let x=0;x<=1440;x++) ctx.lineTo(x,390+78*j+65*Math.sin(0.006*x+i+3*j)+51*Math.cos(0.003*x+j))
    ctx.lineTo(1440,960)
    ctx.fillStyle=colors[2]
    ctx.globalAlpha=0.24+0.08*j
    ctx.fill()
  }
  const image = ctx.getImageData(0,0,c.width,c.height)
  let seed = 19
  for(let p=0;p<image.data.length;p+=4){
    seed=seed*16807%2147483647
    const grain=seed%13-6
    for(let j=0;j<3;j++) image.data[p+j]+=grain
  }
  ctx.putImageData(image,0,0)
  const blob = await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject()))
  return new File([blob],filename,{type:'image/png'})
}

async function sampleScan() {
  const canvas = document.createElement('canvas')
  canvas.width = 1350
  canvas.height = 720
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.fillStyle = '#2153bd'
  ctx.font = 'bold 70px Arial'
  ctx.fillText('LOCALDOC',94,145)
  ctx.fillRect(94,193,1160,5)
  ctx.fillStyle = '#17233b'
  ctx.font = '58px Arial'
  ctx.fillText('Meeting notes',94,305)
  ctx.fillText('13800138000',94,445)
  ctx.fillText('hello@example.com',94,585)
  const blob = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject()))
  return new File([blob],t('会议记录样例.png','Sample notes.png'),{type:'image/png'})
}

export async function makeExample(tool:Tool) {
  if(tool==='images'||tool==='toPdf') return Promise.all([0,1,2].map(picture))
  if(tool==='ocr') return [await sampleScan()]
  const {PDFDocument, StandardFonts, rgb} = await import('pdf-lib')
  if(tool==='compare'){
    const zh=getLocale()==='zh'
    const {chineseText}=await import('./exampleText')
    return Promise.all([false,true].map(async revised=>{
      const pdf = await PDFDocument.create()
      const body = await pdf.embedFont(StandardFonts.Helvetica)
      const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
      const page = pdf.addPage([520,600])
      const ink=rgb(.1,.16,.28), blue=rgb(.19,.34,.79)
      const drawChinese=zh?chineseText(pdf):undefined
      const line=(value:string,y:number,size=15,heading=false,color=ink)=>{
        if(drawChinese&&/[^\x00-\x7f]/.test(value))drawChinese(page,value,40,y,size,color)
        else page.drawText(value,{x:40,y,size,font:heading?bold:body,color})
      }
      line('LOCALDOC     /     SAMPLE    026',552,12,true,blue)
      line(zh?'项目服务合同':'Service Agreement',498,30,true)
      page.drawLine({start:{x:40,y:476},end:{x:480,y:476},color:blue,thickness:2})
      const fee=revised?'18,500':'12,500', term=revised?'15':'30'
      line(zh?'第一条　服务费用':'01    Project fee',430,17,true,blue)
      line(zh?'本项目含税服务费为人民币'+fee+'元。':'Total fee: USD '+fee+'.00 including tax.',395)
      line(zh?'第二条　付款期限':'02    Payment terms',336,17,true,blue)
      line(zh?'甲方应在验收后'+term+'日内支付全部款项。':'Payment is due within '+term+' days of delivery.',301)
      line(zh?'第三条　使用权转让':'03    Usage rights',242,17,true,blue)
      line(zh?'甲方'+(revised?'':'不')+'得向第三方转让使用权。':'The client may '+(revised?'':'not ')+'transfer the license.',207)
      if(revised) line(zh?'转让前须书面通知乙方。':'Written notice is required.',176)
      page.drawLine({start:{x:40,y:96},end:{x:480,y:96},color:rgb(.8,.84,.92)})
      line(zh?'虚构合同示例，仅供体验文字对比功能。':'Fictional example    /    For review only',61,12,false,blue)
      const name = revised?t('服务合同 · 修订稿.pdf','Agreement - revised.pdf'):t('服务合同 · 原稿.pdf','Agreement - original.pdf')
      return new File([Uint8Array.from(await pdf.save())],name,{type:'application/pdf'})
    }))
  }
  if(tool==='compress'){
    const pdf = await PDFDocument.create()
    const png = await pdf.embedPng(await (await picture(0)).arrayBuffer())
    pdf.addPage([720,480]).drawImage(png,{width:720,height:480})
    return [new File([Uint8Array.from(await pdf.save())],t('风景画样例.pdf','Landscape.pdf'),{type:'application/pdf'})]
  }
  if(tool==='watermark'){
    const pdf = await PDFDocument.create()
    const page = pdf.addPage([720,440])
    const ink = rgb(.09,.16,.34), blue = rgb(.18,.37,.94)
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
    page.drawRectangle({x:0,y:0,width:720,height:440,color:rgb(.95,.97,1)})
    page.drawRectangle({x:0,y:343,width:720,height:97,color:ink})
    page.drawText('LOCALDOC   /   MEMBER CARD',{x:36,y:379,size:24,color:rgb(1,1,1),font:bold})
    page.drawText('DEMO',{x:598,y:379,size:24,color:rgb(.58,.8,1),font:bold})
    page.drawRectangle({x:38,y:86,width:198,height:214,color:rgb(.84,.9,1)})
    page.drawCircle({x:137,y:221,size:44,color:blue})
    page.drawEllipse({x:137,y:125,xScale:76,yScale:39,color:blue})
    page.drawText('Alex Example',{x:279,y:246,size:38,font:bold,color:ink})
    page.drawText('CARD NO.     LD-00001',{x:280,y:182,size:20,color:ink})
    page.drawText('LOCALDOC BOOK CLUB',{x:280,y:124,size:20,font:bold,color:blue})
    page.drawText('FICTIONAL SAMPLE     /     NOT A VALID ID',{x:38,y:36,size:14,color:ink})
    return [new File([Uint8Array.from(await pdf.save())],t('虚构会员卡.pdf','Sample membership card.pdf'),{type:'application/pdf'})]
  }
  const contract = tool==='redact'
  const docs = contract ? [t('服务合同样例.pdf','Sample agreement.pdf')] : [t('项目计划.pdf','Project plan.pdf')]
  if(tool==='pdf') docs.push(t('设计提案.pdf','Design proposal.pdf'))
  return Promise.all(docs.map(async(name,i)=>{
    const pdf = await PDFDocument.create()
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
    const text = await pdf.embedFont(StandardFonts.Helvetica)
    const ink = rgb(.09,.14,.26)
    const blue = i?rgb(.44,.32,.92):rgb(.17,.36,.95)
    for(let j=0;j<(contract?1:3);j++){
      const page = pdf.addPage([560,750])
      const draw = (s:string,y:number,size:number,heavy=false,color=ink)=>page.drawText(s,{x:48,y,size,color,font:heavy?bold:text})
      draw('LOCALDOC    /    DEMO',682,13,true,blue)
      page.drawLine({start:{x:48,y:653},end:{x:512,y:653},color:blue,thickness:2})
      if(contract){
        draw('Service Agreement',585,32,true)
        draw('Fictional billing details for a redaction preview',540,15)
        const fields = ['Mobile      13800138000','ID             11010119900101001X','Email        hello@example.com','Card         4111 1111 1111 1111','Total         $ 12,500.00']
        fields.forEach((f,n)=>draw(f,462-58*n,18))
        draw('Sample only    /    Please review all masks before export.',65,12,false,blue)
      }else{
        draw((i?['Visual Design','Color System','Prototypes']:['Project Plan','Insights','Roadmap'])[j],560,45,true)
        draw('0'+(i+1)+'    /    '+(j+1)+' of 3',515,17,false,blue)
        page.drawRectangle({x:48,y:130,width:464,height:320,color:blue,opacity:.08})
        for(let n=0;n<6;n++){
          const size = 148 - 16*n
          if(i) page.drawCircle({x:205+26*n,y:283+2*j,size:size*(1-j*.12),color:blue,opacity:.2+.09*n})
          else page.drawRectangle({x:75+70*n,y:158,width:53,height:85+((n+4*j)*37)%188,color:blue,opacity:.25+.13*n})
        }
        draw('STUDIO    /    DOCUMENT  0'+(j+1),68,12,true)
      }
    }
    return new File([Uint8Array.from(await pdf.save())],name,{type:'application/pdf'})
  }))
}
