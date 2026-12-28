import { markersFor, type DocDetails, type DocKind, type Kind } from './data'

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NUM = String.raw`(?<![\w.-])(\d+(?:\.\d+)?)(?![\d.-]*\d)(?!-)`
const MONEY = String.raw`\$?\s?(\d{1,3}(?:,\d{3})*\.\d{2})`
const DATE = String.raw`(?:[a-z]{3,9}\.? \d{1,2}(?:,? \d{4})?|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})`

// Other names labs commonly print for a marker; the marker name itself is always tried first
const ALIASES: Record<string, string[]> = {
  'Vitamin D (25-OH)': ['25-Hydroxy Vitamin D', 'Vitamin D, 25-Hydroxy', 'Vitamin D'],
  'HbA1c': ['Hemoglobin A1c', 'A1c'],
  'Fasting glucose': ['Glucose'],
  'Total cholesterol': ['Cholesterol, Total', 'Cholesterol Total'],
  'Folate (serum)': ['Folate'],
  'FSH (day 3)': ['FSH'],
  'FSH (male)': ['FSH'],
  'Estradiol (day 3)': ['Estradiol'],
  'Progesterone (mid-luteal)': ['Progesterone'],
  'Testosterone (total)': ['Testosterone, Total', 'Testosterone'],
  'CO2 (bicarbonate)': ['CO2', 'Bicarbonate'],
  'Free T4': ['T4, Free'],
}
// Keeps "Hemoglobin A1c" from being read as Hemoglobin
const NOT_FOLLOWED_BY: Record<string, string> = { Hemoglobin: String.raw`\s*A1c` }

const first = (text: string, re: RegExp) => text.match(re)?.[1]?.trim()

export function findLabValues(text: string, kind: Kind): DocDetails['labs'] {
  const found: DocDetails['labs'] = []
  for (const m of markersFor(kind)) {
    for (const name of [m.name, ...(ALIASES[m.name] ?? [])]) {
      const guard = NOT_FOLLOWED_BY[name] ? `(?!${NOT_FOLLOWED_BY[name]})` : ''
      const re = new RegExp(String.raw`(?<![A-Za-z])${esc(name)}(?![A-Za-z])${guard}[^\n\d]{0,30}?${NUM}`, 'i')
      const value = first(text, re)
      if (value !== undefined) {
        found.push({ marker: m.name, value: Number(value) })
        break
      }
    }
  }
  return found
}

function billFields(text: string, kind: DocKind): DocDetails['fields'] {
  const fields: DocDetails['fields'] = []
  const add = (label: string, value?: string) => { if (value) fields.push({ label, value }) }
  if (kind === 'phone') add('Provider', first(text, /\b(T-?\s?Mobile|Verizon|AT&T)\b/i)?.replace(/\s/g, ''))
  add('Amount due', first(text, new RegExp(String.raw`(?:total amount due|amount due|total due|balance due|amount to pay|please pay)[^\d\n$]{0,30}${MONEY}`, 'i'))?.replace(/^/, '$'))
  add('Due date', first(text, new RegExp(String.raw`(?:due date|payment due|due by|pay by)[^\n]{0,15}?(${DATE})`, 'i')))
  const period = text.match(new RegExp(String.raw`(?:billing period|service period|statement period|bill period|service dates?|service from)[^\n]{0,10}?(${DATE})\s*(?:-|–|to|through|thru)\s*(${DATE})`, 'i'))
  if (period) add('Billing period', `${period[1]} – ${period[2]}`)
  if (kind === 'electricity') {
    const kwh = first(text, /(?:total usage|energy usage|usage|kwh used)[^\n]{0,30}?(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*kWh/i)
      ?? first(text, /(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*kWh\b/i)
    add('Usage', kwh && `${kwh} kWh`)
  }
  if (kind === 'water') {
    const m = text.match(/(\d{1,3}(?:,\d{3})*(?:\.\d+)?)\s*(gallons|gal|ccf|hcf)\b/i)
    add('Usage', m ? `${m[1]} ${m[2]}` : undefined)
  }
  return fields
}

const CHARGE = /\(\s?\$\s?\d{1,3}(?:,\d{3})*\.\d{2}\s?\)|[-–]?\s?\$\s?\d{1,3}(?:,\d{3})*\.\d{2}(?:\s?CR\b)?/g

// Every line with a $ amount. A line with no words (amounts printed in their own column) takes the label of the line above.
export function chargeLines(text: string): NonNullable<DocDetails['charges']> {
  const rows: NonNullable<DocDetails['charges']> = []
  const seen = new Set<string>()
  let lastLabel = ''
  for (const line of text.split('\n')) {
    const amounts = (line.match(CHARGE) ?? []).map((a) => a.replace(/\s+/g, '').replace('–', '-'))
    const label = line.replace(CHARGE, ' ').replace(/\s+/g, ' ').trim()
    if (!amounts.length) {
      if (/[a-z]/i.test(label)) lastLabel = label
      continue
    }
    const row = { label: /[a-z0-9]/i.test(label) ? label : lastLabel, amounts }
    const key = `${row.label}|${amounts.join()}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push(row)
    if (rows.length >= 300) break
  }
  return rows
}

// Column headers in a carrier's per-line summary table, matched in the order they appear on the line
const LINE_COLUMNS: [RegExp, string][] = [
  [/\bplans?\b/i, 'Plan'],
  [/\busage\b/i, 'Usage'],
  [/\bequipment\b|\bdevices?\b/i, 'Device payment'],
  [/\bservices\b/i, 'Services'],
  [/\bone-?\s?time\b/i, 'One-time charges'],
  [/\btax(?:es)?\b|\bfees\b/i, 'Taxes & fees'],
  [/\btotal\b/i, 'Total'],
]
const DEFAULT_LINE_COLUMNS = ['Plan', 'Device payment', 'Services', 'One-time charges', 'Total']
const PHONE = String.raw`\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}`
const formatPhone = (s: string) => s.replace(/\D/g, '').replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3')
const CELL = /[-–]?\$\s?\d{1,3}(?:,\d{3})*\.\d{2}|(?<=^|\s)[-–](?=\s|$)/g

type Column = { name: string; start: number; end: number }

// Finds the header row (3+ column names) and each column's character span; names split over two lines are looked up nearby
function headerColumns(lines: string[]): { at: number; columns: Column[] } | undefined {
  const at = lines.findIndex((l) => LINE_COLUMNS.filter(([re]) => re.test(l)).length >= 3)
  if (at < 0) return undefined
  const nearby = [at, at - 1, at + 1, at - 2, at + 2].filter((i) => i >= 0 && i < lines.length)
  const columns: Column[] = []
  for (const [re, name] of LINE_COLUMNS) {
    for (const i of nearby) {
      const m = re.exec(lines[i])
      if (!m) continue
      // Extend to the rest of the header word group, e.g. "ONE-TIME CHARGES"
      const rest = lines[i].slice(m.index).match(/^\S+(?: \S+)*/)?.[0] ?? m[0]
      columns.push({ name, start: m.index, end: m.index + rest.length })
      break
    }
  }
  return { at, columns: columns.sort((x, y) => x.start - y.start) }
}

// Puts each cell under the header nearest to it; falls back to right-aligning when positions aren't known
function placeCells(cells: { value: string; start: number; end: number }[], columns: Column[], positioned: boolean): string[] {
  const out: string[] = columns.map(() => '')
  if (!positioned) {
    const values = cells.map((c) => c.value).slice(-columns.length)
    values.forEach((v, i) => { out[columns.length - values.length + i] = v })
    return out
  }
  const taken = new Set<number>()
  for (const c of cells) {
    const mid = (c.start + c.end) / 2
    const ranked = columns
      .map((col, i) => ({ i, d: mid < col.start ? col.start - mid : mid > col.end ? mid - col.end : 0, c: Math.abs(mid - (col.start + col.end) / 2) }))
      .sort((x, y) => x.d - y.d || x.c - y.c)
    const pick = ranked.find((r) => !taken.has(r.i))
    if (!pick) continue
    taken.add(pick.i)
    out[pick.i] = c.value
  }
  return out
}

const LINE_TYPE = /\b(voice|wearable|tablet|mobile internet|hotspot|smartwatch|watch|data)\b/i
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

// Each line's section in the bill starts with its number, and the next line or two read "Name | Voice".
// Sections sit side by side, so the type nearest to the right of the number's column is the one that belongs to it.
export function lineTypes(layout: string): Map<string, string> {
  const lines = layout.split('\n')
  const types = new Map<string, string>()
  for (const [n, line] of lines.entries()) {
    for (const m of line.matchAll(new RegExp(PHONE, 'g'))) {
      const key = formatPhone(m[0])
      if (types.has(key)) continue
      let best: { type: string; d: number } | undefined
      for (let k = n + 1; k <= n + 3 && k < lines.length; k++) {
        for (const t of lines[k].matchAll(/\|\s*([A-Za-z][A-Za-z ]*?)(?=\s{2,}|\s*\||\s*$)/g)) {
          const d = t.index - m.index
          if (d < -5 || d > 60 || !LINE_TYPE.test(t[1])) continue
          if (!best || Math.abs(d) < best.d) best = { type: titleCase(t[1].trim()), d: Math.abs(d) }
        }
      }
      if (best) types.set(key, best.type)
    }
  }
  return types
}

const ROW_LABEL = String.raw`${PHONE}|Account(?: charges)?|Totals?|No\. of lines`
const TRAILING_CELLS = /(?:\s+(?:[-–]|[-–]?\$\s?\d{1,3}(?:,\d{3})*\.\d{2}))+\s*$/

// The bill summary's per-line table: "Account", "Totals" and one row per phone number.
// Blank cells are usually printed as "-", so a row's last N cells line up with the N headers; without them,
// layout text (items placed at their x positions) puts each amount under the nearest header.
export function phoneLineTable(text: string, layout?: string): Pick<DocDetails, 'lineColumns' | 'phoneLines'> {
  const lines = (layout ?? text).split('\n')
  const header = headerColumns(lines)
  const columns: Column[] = header?.columns.length ? header.columns : DEFAULT_LINE_COLUMNS.map((name) => ({ name, start: 0, end: 0 }))
  const positioned = !!layout && !!header?.columns.length
  const types = layout ? lineTypes(layout) : new Map<string, string>()
  const rows = new Map<string, NonNullable<DocDetails['phoneLines']>[number]>()
  for (const [n, line] of lines.entries()) {
    if (header && n <= header.at) continue
    const m = line.match(new RegExp(String.raw`^(\s*)(${ROW_LABEL})\b(.*)$`, 'i'))
    if (!m) continue
    const isPhone = new RegExp(`^${PHONE}$`).test(m[2])
    const key = isPhone ? formatPhone(m[2]) : /^account/i.test(m[2]) ? 'Account' : 'Totals'
    // The summary comes first in the bill; later pages repeat numbers with other amounts
    if (rows.has(key)) continue
    const tail = m[3].match(TRAILING_CELLS)
    if (!tail) continue
    const offset = m[1].length + m[2].length + tail.index!
    const cells = [...tail[0].matchAll(CELL)].map((c) => ({
      value: /^[-–]$/.test(c[0]) ? '' : c[0].replace(/\s/g, '').replace('–', '-'),
      start: offset + c.index,
      end: offset + c.index + c[0].length,
    }))
    if (!cells.some((c) => c.value)) continue
    // "Total due $429.48" and the like aren't table rows
    if (!isPhone && cells.length < Math.min(2, columns.length)) continue
    const values = cells.length >= columns.length
      ? cells.slice(-columns.length).map((c) => c.value)
      : placeCells(cells.filter((c) => c.value), columns, positioned)
    const label = m[3].slice(0, tail.index).replace(/\s+p\.\s?\d+\b/gi, '').replace(/\s+/g, ' ').trim()
    const type = types.get(key) ?? (LINE_TYPE.test(label) ? label : undefined)
    rows.set(key, { line: key, ...(type ? { type } : {}), values })
  }
  if (![...rows.keys()].some((k) => k.startsWith('('))) return {}
  return { lineColumns: columns.map((c) => c.name), phoneLines: [...rows.values()] }
}

export function detectBillType(text: string, name = ''): 'summary' | 'detail' {
  if (/detail/i.test(name)) return 'detail'
  if (/summary/i.test(name)) return 'summary'
  return /detailed charges|detailed bill|itemized/i.test(text) ? 'detail' : 'summary'
}

// Itemized charges from a detailed bill, grouped under the phone number (or Account) section they appear in
export function phoneLineItems(text: string): NonNullable<DocDetails['lineItems']> {
  const start = text.search(/detailed charges/i)
  const items: NonNullable<DocDetails['lineItems']> = []
  let section = 'Account'
  let lastLabel = ''
  for (const raw of (start >= 0 ? text.slice(start) : text).split('\n')) {
    const line = raw.trim()
    const head = line.match(new RegExp(String.raw`^(${PHONE}|Account)\b`, 'i'))
    if (head) {
      // A section header; its amounts are the section's totals, already in the summary
      section = /^account$/i.test(head[1]) ? 'Account' : formatPhone(head[1])
      lastLabel = ''
      continue
    }
    const amounts = (line.match(CHARGE) ?? []).map((a) => a.replace(/\s+/g, '').replace('–', '-'))
    const label = line.replace(CHARGE, ' ').replace(/\s+/g, ' ').trim()
    if (!amounts.length) {
      if (/[a-z]/i.test(label)) lastLabel = label
      continue
    }
    if (/^totals?\b|amount due|total due|balance/i.test(label)) continue
    items.push({ line: section, label: /[a-z0-9]/i.test(label) ? label : lastLabel, amount: amounts[amounts.length - 1] })
    if (items.length >= 500) break
  }
  return items
}

export function detectDocKind(text: string, labCount: number): DocKind {
  const t = text.toLowerCase()
  if (/\b(t-?\s?mobile|verizon|at&t)\b/.test(t)) return 'phone'
  if (/\bkwh\b|\belectric/.test(t)) return 'electricity'
  if (/\bwater\b/.test(t) && /\b(gallons?|gal|ccf|hcf|sewer)\b/.test(t)) return 'water'
  if (labCount >= 2) return 'lab'
  return 'other'
}

export function describeText(text: string, kind: Kind, name = '', layout?: string): DocDetails {
  if (!text.trim()) return { kind: 'other', fields: [], labs: [], noText: true }
  const labs = findLabValues(text, kind)
  const docKind = detectDocKind(text, labs.length)
  if (docKind === 'lab') return { kind: 'lab', fields: [], labs }
  const fields = billFields(text, docKind)
  const charges = docKind === 'other' ? [] : chargeLines(text)
  const billType = docKind === 'phone' ? detectBillType(text, name) : undefined
  const lineTable = docKind === 'phone' ? phoneLineTable(text, layout) : {}
  const lineItems = billType === 'detail' ? phoneLineItems(text) : []
  const preview = docKind === 'other' && !fields.length ? text.replace(/\s+/g, ' ').trim().slice(0, 300) : undefined
  return { kind: docKind, fields, labs: [], ...(billType ? { billType } : {}), ...lineTable, ...(lineItems.length ? { lineItems } : {}), ...(charges.length ? { charges } : {}), ...(preview ? { preview } : {}) }
}
