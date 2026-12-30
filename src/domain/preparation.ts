import { today, type AppData } from './data'
import { isCalendarDate } from './pregnancy'

const DAY = 864e5
const dateMs = (date: string) => Date.parse(`${date}T00:00:00Z`)
const shift = (date: string, days: number) => new Date(dateMs(date) + days * DAY).toISOString().slice(0, 10)

export function cycleStarts(data: AppData): string[] {
  const profilePeriod = data.kind === 'female' && data.profile.lastMenstrualPeriodDate ? [data.profile.lastMenstrualPeriodDate] : []
  const periods = [...new Set([...data.logs.filter((l) => l.period).map((l) => l.date), ...profilePeriod])].filter(isCalendarDate).sort()
  return periods.filter((d, i) => i === 0 || (dateMs(d) - dateMs(periods[i - 1])) / DAY > 5)
}

export function latestWeight(data: AppData, asOf = today()) {
  return [...data.logs]
    .filter((l) => l.date <= asOf && l.weightKg !== undefined && Number.isFinite(l.weightKg) && l.weightKg > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0]
}

export function cycleEstimate(data: AppData, asOf = today()) {
  if (data.kind !== 'female' || data.profile.phase !== 'preconception') return null
  const starts = cycleStarts(data).filter((d) => d <= asOf)
  const lastStart = starts.at(-1)
  if (!lastStart) return null
  const gaps = starts.slice(1).map((d, i) => (dateMs(d) - dateMs(starts[i])) / DAY).slice(-6)
  const length = gaps.length
    ? Math.round(gaps.reduce((sum, n) => sum + n, 0) / gaps.length)
    : data.profile.cycleLengthDays
  if (length === undefined || !Number.isFinite(length)) return null
  if (length < 21 || length > 35 || gaps.some((g) => g < 21 || g > 35) || (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 7))
    return { status: 'irregular' as const }
  const nextPeriod = shift(lastStart, length)
  if (nextPeriod < asOf) return { status: 'outdated' as const }
  const ovulation = shift(nextPeriod, -14)
  return {
    status: 'estimated' as const,
    length,
    nextPeriod,
    ovulation,
    fertileStart: shift(ovulation, -5),
    fertileEnd: ovulation,
    source: gaps.length ? 'logged periods' : 'your entered cycle length',
  }
}
