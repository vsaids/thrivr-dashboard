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

export function detectDocKind(text: string, labCount: number): DocKind {
  const t = text.toLowerCase()
  if (/\b(t-?\s?mobile|verizon|at&t)\b/.test(t)) return 'phone'
  if (/\bkwh\b|\belectric/.test(t)) return 'electricity'
  if (/\bwater\b/.test(t) && /\b(gallons?|gal|ccf|hcf|sewer)\b/.test(t)) return 'water'
  if (labCount >= 2) return 'lab'
  return 'other'
}

export function describeText(text: string, kind: Kind): DocDetails {
  if (!text.trim()) return { kind: 'other', fields: [], labs: [], noText: true }
  const labs = findLabValues(text, kind)
  const docKind = detectDocKind(text, labs.length)
  if (docKind === 'lab') return { kind: 'lab', fields: [], labs }
  const fields = billFields(text, docKind)
  const preview = docKind === 'other' && !fields.length ? text.replace(/\s+/g, ' ').trim().slice(0, 300) : undefined
  return { kind: docKind, fields, labs: [], ...(preview ? { preview } : {}) }
}
