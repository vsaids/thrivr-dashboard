import type { CarrierPlanSettings, DocDetails } from './data'

export interface PersonCharges {
  line: string
  type?: string
  free: boolean
  plan: number
  device: number
  services: number
  oneTime: number
  taxes: number
  total: number
}

export interface BillSplit {
  people: PersonCharges[]
  billTotal?: number
  // Plan cost that was on the account row and got split across lines
  accountPlan: number
  // Account-level taxes, fees and other charges split in proportion to each line's plan share
  accountExtras: number
}

export const money = (v: string | undefined) => (v ? Number(v.replace(/[$,]/g, '')) || 0 : 0)
const round = (n: number) => Math.round(n * 100) / 100

export function splitBill(details: DocDetails, settings: CarrierPlanSettings = {}): BillSplit | undefined {
  const cols = details.lineColumns ?? []
  const rows = details.phoneLines ?? []
  if (!rows.length) return undefined
  const get = (row: (typeof rows)[number] | undefined, col: string) => {
    const i = cols.indexOf(col)
    return row && i >= 0 ? money(row.values[i]) : 0
  }
  const account = rows.find((r) => r.line === 'Account')
  const totals = rows.find((r) => r.line === 'Totals')
  const lines = rows.filter((r) => r.line.startsWith('('))
  const free = new Set(settings.freeLines ?? [])
  const priceFor = (type?: string) => {
    const key = Object.keys(settings.typePrices ?? {}).find((k) => k.toLowerCase() === (type ?? '').toLowerCase())
    return key ? settings.typePrices![key] : undefined
  }

  let accountPlan = get(account, 'Plan')
  const accountOwn = get(account, 'Device payment') + get(account, 'Usage') + get(account, 'Services') + get(account, 'One-time charges') + get(account, 'Taxes & fees')
  const accountTotal = get(account, 'Total')
  // When the account row has a Total, anything not under a named column there is taxes and fees
  const accountExtras = accountTotal ? accountTotal - accountPlan : accountOwn

  // Lines with a set price for their type (e.g. a wearable) take it out of the account plan first
  const own = lines.map((r) => {
    let plan = get(r, 'Plan')
    let fixed = plan > 0
    const price = priceFor(r.type)
    if (!fixed && price !== undefined) {
      plan = price
      fixed = true
      accountPlan -= price
    }
    return { r, plan, fixed }
  })
  const sharers = own.filter((o) => !o.fixed && !free.has(o.r.line))
  const share = sharers.length ? Math.max(0, accountPlan) / sharers.length : 0

  const planOf = own.map((o) => o.plan + (!o.fixed && !free.has(o.r.line) ? share : 0))
  const planSum = planOf.reduce((a, b) => a + b, 0)
  const people = own.map((o, i) => {
    const weight = planSum ? planOf[i] / planSum : 1 / own.length
    const extra = accountExtras * weight
    const lineTotal = get(o.r, 'Total')
    const ownTaxes = get(o.r, 'Taxes & fees')
    const pricedFromAccount = !get(o.r, 'Plan') && o.fixed ? o.plan : 0
    return {
      line: o.r.line,
      ...(o.r.type ? { type: o.r.type } : {}),
      free: free.has(o.r.line),
      plan: round(planOf[i]),
      device: get(o.r, 'Device payment'),
      services: round(get(o.r, 'Services') + get(o.r, 'Usage')),
      oneTime: get(o.r, 'One-time charges'),
      taxes: round(ownTaxes + extra),
      total: round(lineTotal + (planOf[i] - o.plan) + pricedFromAccount + extra),
    }
  })
  // Rounding each line's share can leave a few cents over or under; put them on the line with the biggest plan share
  const diff = round(accountExtras - people.reduce((a, p) => a + (p.taxes - get(lines.find((r) => r.line === p.line), 'Taxes & fees')), 0))
  if (diff && people.length) {
    const top = people.reduce((a, b) => (b.plan > a.plan ? b : a))
    top.taxes = round(top.taxes + diff)
    top.total = round(top.total + diff)
  }
  return { people, billTotal: get(totals, 'Total') || undefined, accountPlan: round(get(account, 'Plan')), accountExtras: round(accountExtras) }
}
