import type { PDFPageProxy } from 'pdfjs-dist'
import { describeText } from '../../domain/documentDetails'
import type { DocDetails, Kind } from '../../domain/data'

export const isPdf = (f: { type: string; name: string }) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

type TextItems = Awaited<ReturnType<PDFPageProxy['getTextContent']>>['items']
// Points per character when keeping horizontal positions; about one character of 9-10pt text
const PT_PER_CHAR = 4

// Rebuilds visual lines from item positions, so each table row becomes one line.
// With layout, each item starts at a column matching its x position, so table cells line up under their headers.
export function pageLines(items: TextItems, layout: boolean): string {
  const rows: { y: number; parts: { x: number; s: string }[] }[] = []
  for (const it of items) {
    if (!('str' in it) || !it.str.trim()) continue
    const [x, y] = [it.transform[4], it.transform[5]]
    const row = rows.find((r) => Math.abs(r.y - y) <= 2)
    if (row) row.parts.push({ x, s: it.str })
    else rows.push({ y, parts: [{ x, s: it.str }] })
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => r.parts.sort((a, b) => a.x - b.x).reduce((line, p) => {
      const s = p.s.trim()
      if (!line) return layout ? ' '.repeat(Math.round(p.x / PT_PER_CHAR)) + s : s
      const pad = layout ? Math.max(1, Math.round(p.x / PT_PER_CHAR) - line.length) : 1
      return line + ' '.repeat(pad) + s
    }, ''))
    .join('\n')
}

async function pdfText(file: Blob): Promise<{ text: string; layout: string }> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    const text: string[] = []
    const layout: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent()
      text.push(pageLines(items, false))
      layout.push(pageLines(items, true))
    }
    return { text: text.join('\n'), layout: layout.join('\n') }
  } finally {
    await task.destroy()
  }
}

// Returns undefined for non-PDFs, or when the PDF can't be read
export async function readDocDetails(file: Blob, name: string, kind: Kind): Promise<DocDetails | undefined> {
  if (!isPdf({ type: file.type, name })) return undefined
  try {
    const { text, layout } = await pdfText(file)
    return describeText(text, kind, name, layout)
  } catch {
    return undefined
  }
}
