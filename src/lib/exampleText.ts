import {
  type PDFDocument, type PDFPage, type RGB, PDFHexString, PDFString, beginText, endText, moveText,
  popGraphicsState, pushGraphicsState, setFillingColor, setFontAndSize, showText,
} from 'pdf-lib'

// The Chinese demo uses the same standard CMap path as imported Chinese PDFs.
// Keep digits half-width and CJK glyphs full-width in the sample's CID font.
export function chineseText(doc:PDFDocument){
  const cid=doc.context.obj({
    Type:'Font', Subtype:'CIDFontType0', BaseFont:'STSong-Light', DW:1000, W:[1,95,500],
    FontDescriptor:doc.context.register(doc.context.obj({
      Type:'FontDescriptor',FontName:'STSong-Light',Flags:6,FontBBox:[-25,-254,1000,880],
      ItalicAngle:0,Ascent:880,Descent:-120,CapHeight:740,StemV:58,
    })),
    CIDSystemInfo:{Registry:PDFString.of('Adobe'),Ordering:PDFString.of('GB1'),Supplement:4},
  })
  const font=doc.context.register(doc.context.obj({
    Type:'Font',Subtype:'Type0',BaseFont:'STSong-Light',Encoding:'UniGB-UCS2-H',DescendantFonts:[doc.context.register(cid)],
  }))
  return (page:PDFPage,body:string,x:number,y:number,size:number,color:RGB)=>{
    const ref=page.node.newFontDictionary('Chinese',font)
    const hex=PDFHexString.fromText(body).asString().slice(4) // UniGB expects big-endian text without a BOM.
    page.pushOperators(pushGraphicsState(),beginText(),setFillingColor(color),setFontAndSize(ref,size),
      moveText(x,y),showText(PDFHexString.of(hex)),endText(),popGraphicsState())
  }
}
