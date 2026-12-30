import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { changeKind, defaultData, mergeData, today, type AppData } from '../src/domain/data'
import { cycleEstimate, latestWeight } from '../src/domain/preparation'
import { ProfileView } from '../src/components/views/ProfileView'
import { Preparation } from '../src/components/views/Preparation'

function periods(dates: string[]): AppData {
  return { ...defaultData(), logs: dates.map((date) => ({ date, period: true, symptoms: [], supplements: [] })) }
}

test('saved male profile, goals, medications and food logs survive loading', () => {
  const data = defaultData('male')
  data.profile = { ...data.profile, completed: true, displayName: 'Example', heightCm: 180, targetWeightKg: 80 }
  data.medications = [{ id: 'm1', name: 'Example medication', instructions: 'As prescribed' }]
  data.logs = [{ date: today(), symptoms: [], supplements: [], weightKg: 90, foodNotes: 'Lunch', medicationsTaken: ['m1'] }]
  assert.deepEqual(mergeData(JSON.parse(JSON.stringify(data))), data)
  assert.equal(mergeData(null).profile.completed, undefined)
  const legacy = JSON.parse(JSON.stringify(data))
  delete legacy.config
  assert.ok(mergeData(legacy).config.sleepTarget)
})

test('changing sex updates standard checklist while keeping custom tasks and completed history', () => {
  const data = defaultData()
  data.tasks.find((t) => t.text.startsWith('Consider carrier'))!.done = true
  data.tasks.push({ id: 'custom', phase: 'preconception', text: 'Our appointment', custom: true, done: true })
  const male = changeKind(data, 'male')
  assert.equal(male.kind, 'male')
  assert.ok(male.tasks.some((t) => t.text.startsWith('Semen analysis')))
  assert.ok(!male.tasks.some((t) => t.text.startsWith('Start tracking cycle')))
  assert.ok(male.tasks.find((t) => t.id === 'custom')?.done)
  assert.ok(male.tasks.find((t) => t.text === 'Consider carrier screening / genetic counseling')?.done)
  assert.equal(new Set(male.tasks.map((t) => t.id)).size, male.tasks.length)
  const female = changeKind(male, 'female')
  assert.equal(new Set(female.tasks.map((t) => t.id)).size, female.tasks.length)
  assert.ok(female.tasks.find((t) => t.text === 'Consider carrier screening / genetic counseling')?.done)
})

test('regular logged periods produce a six-day fertile window including estimated ovulation', () => {
  const data = periods(['2026-10-01', '2026-10-02', '2026-10-29', '2026-11-26'])
  assert.deepEqual(cycleEstimate(data, '2026-12-01'), {
    status: 'estimated', length: 28, nextPeriod: '2026-12-24', ovulation: '2026-12-10',
    fertileStart: '2026-12-05', fertileEnd: '2026-12-10', source: 'logged periods',
  })
})

test('one period needs an entered cycle length, and logged intervals override it', () => {
  const data = periods(['2026-12-01'])
  assert.equal(cycleEstimate(data, '2026-12-02'), null)
  data.profile.cycleLengthDays = 30
  assert.equal(cycleEstimate(data, '2026-12-02')?.status, 'estimated')
  data.logs.push({ date: '2026-12-29', period: true, symptoms: [], supplements: [] })
  const estimate = cycleEstimate(data, '2026-12-30')
  assert.equal(estimate?.status, 'estimated')
  if (estimate?.status === 'estimated') assert.equal(estimate.length, 28)
})

test('variable cycles and out-of-range cycles withhold dates', () => {
  assert.deepEqual(cycleEstimate(periods(['2026-10-01', '2026-10-22', '2026-11-26']), '2026-11-27'), { status: 'irregular' })
  assert.deepEqual(cycleEstimate(periods(['2026-10-01', '2026-11-10']), '2026-11-11'), { status: 'irregular' })
})

test('past estimates are not projected forward; pregnancy, postpartum and male profiles have no estimates', () => {
  const data = periods(['2026-10-01', '2026-10-29'])
  assert.deepEqual(cycleEstimate(data, '2026-11-27'), { status: 'outdated' })
  data.profile.phase = 'pregnancy'
  assert.equal(cycleEstimate(data, '2026-11-01'), null)
  data.profile.phase = 'postpartum'
  assert.equal(cycleEstimate(data, '2026-11-01'), null)
  data.profile.phase = 'preconception'
  data.kind = 'male'
  assert.equal(cycleEstimate(data, '2026-11-01'), null)
})

test('future period logs do not affect a current estimate', () => {
  const data = periods(['2026-12-01', '2027-01-01'])
  data.profile.cycleLengthDays = 28
  const estimate = cycleEstimate(data, '2026-12-02')
  assert.equal(estimate?.status, 'estimated')
  if (estimate?.status === 'estimated') assert.equal(estimate.nextPeriod, '2026-12-29')
})

test('latest weight ignores invalid entries and future measurements', () => {
  const data = defaultData()
  data.logs = [
    { date: today(), weightKg: 80, symptoms: [], supplements: [] },
    { date: '9999-01-01', weightKg: 75, symptoms: [], supplements: [] },
    { date: today(), weightKg: -1, symptoms: [], supplements: [] },
  ]
  assert.equal(latestWeight(data)?.weightKg, 80)
})

test('incomplete profile asks for sex without preselecting female; completed profiles retain selection', () => {
  const data = defaultData()
  const render = () => renderToStaticMarkup(createElement(ProfileView, { data, update: () => {} }))
  assert.match(render(), /value="" disabled="" selected="">Choose sex/)
  assert.match(render(), /Set up your own health details/)
  data.kind = 'male'
  data.profile.completed = true
  assert.match(render(), /value="male" selected="">Male/)
  assert.doesNotMatch(render(), /Set up your own health details/)
})

test('pregnancy preparation does not display a weight-loss goal or fertile-window section', () => {
  const data = defaultData()
  data.profile.phase = 'pregnancy'
  data.profile.targetWeightKg = 50
  const html = renderToStaticMarkup(createElement(Preparation, { data, update: () => {} }))
  assert.doesNotMatch(html, /Agreed goal|Periods &amp; fertile window/)
  assert.match(html, /do not pursue a weight-loss plan/)
})

test('profile editing offers separate planning dates without bringing back weight goals or phase', () => {
  for (const phase of ['preconception', 'pregnancy', 'postpartum'] as const) {
    const data = defaultData()
    data.profile.phase = phase
    data.profile.completed = true
    data.profile.targetWeightKg = 70
    const html = renderToStaticMarkup(createElement(ProfileView, { data, update: () => {} }))
    assert.doesNotMatch(html, /Agreed weight goal|<label>Phase/)
    assert.match(html, /Planned start of trying/)
    assert.match(html, /Planned conception date/)
    assert.match(html, /First day of last menstrual period/)
    assert.match(html, /Display name/)
    assert.match(html, /Sex for health tracking/)
    assert.match(html, /Height \(cm\)/)
    assert.match(html, /Current weight \(kg\)/)
  }
})
