import { MARKERS, markerRange, type AppData, type InsightCat, type Kind } from './data'
import { cycleEstimate, latestWeight } from './preparation'
import { ageOf } from './accounts'
export { cycleStarts } from './preparation'

export interface Insight {
  level: 'good' | 'info' | 'warn'
  cat: InsightCat
  text: string
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const iso = (d: Date) => d.toISOString().slice(0, 10)
const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return iso(d)
}

export const flagFor = (marker: string, value: number, kind: Kind = 'female'): 'low' | 'high' | 'ok' => {
  const def = MARKERS.find((x) => x.name === marker)
  if (!def) return 'ok'
  const m = markerRange(def, kind)
  if (m.low !== undefined && value < m.low) return 'low'
  if (m.high !== undefined && value > m.high) return 'high'
  return 'ok'
}

export const bmiOf = (data: AppData) => {
  const w = latestWeight(data)?.weightKg
  const h = data.profile.heightCm
  return w && h ? w / (h / 100) ** 2 : undefined
}

export const bmiCategory = (bmi: number): { label: string; tone: 'good' | 'info' | 'warn' } =>
  bmi < 18.5 ? { label: 'Underweight', tone: 'info' }
  : bmi < 25 ? { label: 'Healthy', tone: 'good' }
  : bmi < 30 ? { label: 'Overweight', tone: 'info' }
  : { label: 'Obese', tone: 'warn' }

export const hba1cCategory = (v: number): { label: string; tone: 'good' | 'info' | 'warn' } =>
  v < 5.7 ? { label: 'Normal', tone: 'good' } : v < 6.5 ? { label: 'Prediabetes range', tone: 'info' } : { label: 'Diabetes range', tone: 'warn' }

export const glucoseCategory = (v: number): { label: string; tone: 'good' | 'info' | 'warn' } =>
  v < 100 ? { label: 'Normal', tone: 'good' } : v < 126 ? { label: 'Prediabetes range', tone: 'info' } : { label: 'Diabetes range', tone: 'warn' }

export function buildInsights(data: AppData): Insight[] {
  const out: Insight[] = []
  const add = (cat: InsightCat, level: Insight['level'], text: string) => out.push({ cat, level, text })
  const { config } = data
  const male = data.kind === 'male'
  const age = ageOf(data.profile)
  const recent = data.logs.filter((l) => l.date >= daysAgo(14))
  const month = data.logs.filter((l) => l.date >= daysAgo(30))

  const latest = new Map<string, { value: number; date: string }>()
  for (const l of [...data.labs].sort((a, b) => a.date.localeCompare(b.date))) latest.set(l.marker, l)
  for (const [marker, { value, date }] of latest) {
    const f = flagFor(marker, value, data.kind)
    const def = MARKERS.find((m) => m.name === marker)
    if (f !== 'ok') add('labs', 'warn', `${marker} was ${f} (${value} ${def?.unit}) on ${date}. ${def?.note} Discuss with your doctor.`)
  }
  if (latest.size > 0 && ![...latest].some(([m, x]) => flagFor(m, x.value, data.kind) !== 'ok'))
    add('labs', 'good', 'All of your latest lab values are within the general reference ranges.')

  const a1c = latest.get('HbA1c')
  if (a1c) {
    const c = hba1cCategory(a1c.value)
    add('labs', c.tone, `HbA1c is ${a1c.value}% (${c.label}) as of ${a1c.date}. ${c.tone === 'good' ? '' : data.profile.phase === 'preconception' ? 'Optimizing blood sugar before conception lowers pregnancy risks; discuss with your doctor.' : 'Discuss with your doctor.'}`)
  }

  const bp = recent.filter((l) => l.sys && l.dia)
  if (bp.length >= 3) {
    const s = avg(bp.map((l) => l.sys!)), d = avg(bp.map((l) => l.dia!))
    if (s >= 140 || d >= 90) add('vitals', 'warn', `Average BP over 14 days is ${s.toFixed(0)}/${d.toFixed(0)}. Contact your provider${male ? '' : ', especially if pregnant'}.`)
    else if (s >= 130 || d >= 80) add('vitals', 'info', `Average BP is slightly elevated at ${s.toFixed(0)}/${d.toFixed(0)}. Keep monitoring.`)
    else add('vitals', 'good', `Blood pressure is healthy (avg ${s.toFixed(0)}/${d.toFixed(0)}).`)
  }

  const sleep = recent.filter((l) => l.sleepHrs).map((l) => l.sleepHrs!)
  if (sleep.length >= 3) {
    const a = avg(sleep)
    add('sleep', a < config.sleepTarget ? 'info' : 'good', a < config.sleepTarget ? `Sleep averages ${a.toFixed(1)}h over 14 days, below your ${config.sleepTarget}h target.` : `Sleep averages ${a.toFixed(1)}h, meeting your ${config.sleepTarget}h target.`)
  }

  const w = [...data.logs].filter((l) => l.weightKg).sort((a, b) => a.date.localeCompare(b.date))
  if (w.length >= 2) {
    const change = w[w.length - 1].weightKg! - w[0].weightKg!
    add('weight', 'info', `Weight changed ${change >= 0 ? '+' : ''}${change.toFixed(1)} kg since ${w[0].date}.`)
  }
  const bmi = bmiOf(data)
  if (bmi) {
    const label = bmiCategory(bmi).label.toLowerCase()
    add('weight', bmi >= 18.5 && bmi < 25 ? 'good' : 'info', `BMI is ${bmi.toFixed(1)} (${label}). ${data.profile.phase === 'preconception' ? 'Weight in the healthy range supports fertility' + (male ? ' and sperm quality.' : ' and pregnancy outcomes.') : ''}`)
  } else if (w.length) add('weight', 'info', 'Click your name at the bottom of the sidebar and add your height to see BMI.')

  if (!male && month.length >= 5 && data.profile.phase !== 'postpartum') {
    const pct = (month.filter((l) => l.supplements.includes('Folic acid / Folate') || l.supplements.includes('Prenatal vitamin')).length / month.length) * 100
    if (pct < config.supplementTarget) add('nutrition', 'warn', `Folate/prenatal vitamin logged on only ${pct.toFixed(0)}% of days this month (target ${config.supplementTarget}%).`)
  }

  const estimate = cycleEstimate(data)
  if (estimate?.status === 'estimated')
    add('cycle', 'info', `Estimated next period ${estimate.nextPeriod}, ovulation ${estimate.ovulation}, fertile window ${estimate.fertileStart} to ${estimate.fertileEnd}. Calendar estimates cannot confirm ovulation and are not contraception.`)
  else if (estimate?.status === 'irregular')
    add('cycle', 'info', 'Cycle dates vary or fall outside the estimator range. Predictions are withheld; discuss tracking with your clinician.')
  else if (estimate?.status === 'outdated')
    add('cycle', 'info', 'The estimated period date has passed. Log your next period; if pregnancy is possible, consider a pregnancy test and clinician follow-up.')

  const bbt = data.logs.filter((l) => l.bbtC).sort((a, b) => a.date.localeCompare(b.date)).slice(-20)
  if (!male && bbt.length >= 10) {
    const last = bbt.slice(-3).map((l) => l.bbtC!)
    const base = bbt.slice(0, -3).slice(-6).map((l) => l.bbtC!)
    if (avg(last) - avg(base) >= 0.2) add('cycle', 'info', 'Basal temperature recently shifted up ~0.2°C or more, a possible sign ovulation occurred.')
  }

  if (data.profile.phase === 'preconception') {
    if (male) add('fertility', 'info', 'Sperm quality is affected by heat, smoking, alcohol, weight and sleep, and sperm renews in ~3 months. A semen analysis is worth doing early.')
    else add('fertility', 'info', age >= 35 ? 'At 35+, doctors usually recommend a fertility evaluation after 6 months of trying.' : 'If not pregnant after 12 months of trying, talk to your doctor about a fertility evaluation.')
    if (male && age >= 40) add('fertility', 'info', 'Paternal age over 40 is linked to slightly lower fertility; consider an earlier evaluation.')
  }

  const mood = month.filter((l) => l.mood).map((l) => l.mood!)
  if (mood.length >= 7 && avg(mood) <= 2.5)
    add('mood', 'warn', `Mood has averaged ${avg(mood).toFixed(1)}/5 this month. ${data.profile.phase === 'postpartum' ? 'Persistent low mood after birth can be postpartum depression (partners too); please reach out to a provider.' : 'Consider talking to someone you trust or your provider.'}`)

  const filtered = out.filter((i) => config.insightCats.includes(i.cat))
  if (filtered.length === 0) filtered.push({ cat: 'fertility', level: 'info', text: 'No insights yet. Log daily entries and add lab results, or enable more categories in Customize.' })
  return filtered
}
