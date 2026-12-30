import { today, type AppData, type Profile } from './data'

const DAY = 864e5
const timeOf = (date: string) => Date.parse(`${date}T00:00:00Z`)

export function isCalendarDate(date: string): boolean {
  const time = timeOf(date)
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date
}

export function validatePregnancyDates(profile: Pick<Profile, 'startTryingDate' | 'plannedConceptionDate' | 'lastMenstrualPeriodDate'>, asOf = today()): string | undefined {
  for (const [label, value] of [
    ['Start-trying date', profile.startTryingDate],
    ['Planned conception date', profile.plannedConceptionDate],
    ['First day of the last menstrual period', profile.lastMenstrualPeriodDate],
  ]) {
    if (value && !isCalendarDate(value)) return `${label} must be a valid calendar date.`
  }
  if (profile.lastMenstrualPeriodDate && profile.lastMenstrualPeriodDate > asOf)
    return 'The first day of the last menstrual period cannot be in the future.'
}

export function pregnancyTimeline(data: AppData, asOf = today()) {
  const date = (value?: string) => value && isCalendarDate(value) ? value : undefined
  const startTryingDate = date(data.profile.startTryingDate ?? data.goals2027?.tryingDate)
  const plannedConceptionDate = date(data.profile.plannedConceptionDate)
  const lastMenstrualPeriodDate = data.kind === 'female' ? date(data.profile.lastMenstrualPeriodDate) : undefined
  const add = (value: string, days: number) => new Date(timeOf(value) + days * DAY).toISOString().slice(0, 10)
  return {
    startTryingDate,
    plannedConceptionDate,
    lastMenstrualPeriodDate,
    tryingCountdownDays: startTryingDate ? Math.round((timeOf(startTryingDate) - timeOf(asOf)) / DAY) : undefined,
    conceptionCountdownDays: plannedConceptionDate ? Math.round((timeOf(plannedConceptionDate) - timeOf(asOf)) / DAY) : undefined,
    plannedDeliveryDate: plannedConceptionDate ? add(plannedConceptionDate, 266) : undefined,
    estimatedDueDate: lastMenstrualPeriodDate ? add(lastMenstrualPeriodDate, 280) : undefined,
  }
}

export function pregnancyTargetDate(data: AppData): string {
  const timeline = pregnancyTimeline(data)
  if (data.profile.phase === 'preconception')
    return timeline.startTryingDate ?? timeline.plannedConceptionDate ?? data.profile.targetDate
  if (data.profile.phase === 'pregnancy')
    return timeline.estimatedDueDate ?? timeline.plannedDeliveryDate ?? data.profile.targetDate
  return data.profile.targetDate
}
