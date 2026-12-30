import { changeKind, today, type AppData, type Kind, type Profile } from './data'
import { isCalendarDate } from './pregnancy'
import { latestWeight } from './preparation'

export interface AccountDetails {
  name: string
  email: string
  dob: string
  sex: Kind | ''
  heightCm?: number
  weightKg?: number
  phone: string
}

export function ageOf(profile: Pick<Profile, 'dob' | 'birthYear'>, asOf = today()): number {
  const year = Number(asOf.slice(0, 4))
  if (!profile.dob || !isCalendarDate(profile.dob)) return year - profile.birthYear
  return year - Number(profile.dob.slice(0, 4)) - (asOf.slice(5) < profile.dob.slice(5) ? 1 : 0)
}

export function validateAccountDetails(details: AccountDetails, asOf = today()): string | undefined {
  if (!details.name.trim()) return 'Enter your name.'
  if (!/^[^\s@]+@[^\s@]+$/.test(details.email.trim())) return 'Enter a valid email address.'
  if (!isCalendarDate(details.dob) || details.dob > asOf) return 'Enter a valid date of birth that is not in the future.'
  if (details.sex !== 'female' && details.sex !== 'male') return 'Choose your sex for health tracking.'
  if ([details.heightCm, details.weightKg].some((n) => n !== undefined && (!Number.isFinite(n) || n <= 0)))
    return 'Height and weight must be positive numbers, or left blank.'
  if (details.phone.trim().length > 40) return 'Phone numbers must be 40 characters or fewer.'
}

export function applyAccountDetails(data: AppData, details: AccountDetails, asOf = today()): AppData {
  const error = validateAccountDetails(details, asOf)
  if (error) throw new Error(error)
  const next = changeKind(data, details.sex === 'male' ? 'male' : 'female')
  const existing = data.logs.find((l) => l.date === asOf)
  return {
    ...next,
    profile: {
      ...data.profile, completed: true, displayName: details.name.trim(),
      email: details.email.trim().toLowerCase(), dob: details.dob,
      birthYear: Number(details.dob.slice(0, 4)), phone: details.phone.trim(), heightCm: details.heightCm,
    },
    logs: details.weightKg !== undefined && details.weightKg !== latestWeight(data, asOf)?.weightKg
      ? [...data.logs.filter((l) => l.date !== asOf), { date: asOf, symptoms: [], supplements: [], ...existing, weightKg: details.weightKg }].sort((a, b) => a.date.localeCompare(b.date))
      : data.logs,
  }
}
