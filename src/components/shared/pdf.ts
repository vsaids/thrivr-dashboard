import { describeText } from '../../domain/documentDetails'
import type { DocDetails, Kind } from '../../domain/data'

export const isPdf = (f: { type: string; name: string }) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

async function pdfText(file: Blob): Promise<string> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const doc = await task.promise
  try {
    const pages: string[] = []
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent()
      pages.push(items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join(''))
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
