import type { PDFPageProxy } from 'pdfjs-dist'
import { describeText } from '../../domain/documentDetails'
import type { DocDetails, Kind } from '../../domain/data'

export const isPdf = (f: { type: string; name: string }) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

// Rebuilds visual lines from item positions, so each table row becomes one line
function pageLines(items: Awaited<ReturnType<PDFPageProxy['getTextContent']>>['items']): string {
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
    .map((r) => r.parts.sort((a, b) => a.x - b.x).map((p) => p.s.trim()).join(' '))
    .join('\n')
}

async function pdfText(file: Blob): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      pages.push(pageLines((await (await doc.getPage(i)).getTextContent()).items))
    }
    return pages.join('\n')
  } finally {
    await task.destroy()
  }
}

// Returns undefined for non-PDFs, or when the PDF can't be read
export async function readDocDetails(file: Blob, name: string, kind: Kind): Promise<DocDetails | undefined> {
  if (!isPdf({ type: file.type, name })) return undefined
  try {
    return describeText(await pdfText(file), kind)
  } catch {
    return undefined
  }
}
