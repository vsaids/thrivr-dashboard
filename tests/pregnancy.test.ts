import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defaultData, mergeData, today } from '../src/domain/data'
import { pregnancyTargetDate, pregnancyTimeline, validatePregnancyDates } from '../src/domain/pregnancy'
import { weeklyActivity } from '../src/domain/goals2027'
import { cycleEstimate } from '../src/domain/preparation'
import { autoMilestones } from '../src/domain/milestones'
import { PregnancyTimeline } from '../src/components/shared/PregnancyTimeline'
import { DailyLogView } from '../src/components/views'
import { Activity, Status } from '../src/components/dashboard/widgets'
import { Goals2027 } from '../src/components/views/Goals2027'

test('start trying is a countdown only, never a delivery prediction', () => {
  const data = defaultData()
  data.profile.startTryingDate = '2027-01-10'
  const timeline = pregnancyTimeline(data, '2027-01-01')
  assert.equal(timeline.tryingCountdownDays, 9)
  assert.equal(timeline.plannedDeliveryDate, undefined)
  assert.equal(timeline.estimatedDueDate, undefined)
  assert.equal(pregnancyTimeline(data, '2027-01-10').tryingCountdownDays, 0)
  assert.equal(pregnancyTimeline(data, '2027-01-11').tryingCountdownDays, -1)
})

test('conception and last-period dates give distinct, clearly based delivery estimates', () => {
  const data = defaultData()
  data.profile.plannedConceptionDate = '2027-01-01'
  data.profile.lastMenstrualPeriodDate = '2026-12-18'
  const timeline = pregnancyTimeline(data, '2026-12-30')
  assert.equal(timeline.conceptionCountdownDays, 2)
  assert.equal(timeline.plannedDeliveryDate, '2027-09-24')
  assert.equal(timeline.estimatedDueDate, '2027-09-24')
  data.profile.lastMenstrualPeriodDate = '2027-01-01'
  assert.equal(pregnancyTimeline(data, '2027-01-02').estimatedDueDate, '2027-10-08')
})

test('delivery estimates cross years and leap years without timezone drift', () => {
  const data = defaultData()
  data.profile.plannedConceptionDate = '2027-12-01'
  data.profile.lastMenstrualPeriodDate = '2027-12-01'
  const timeline = pregnancyTimeline(data, '2028-01-01')
  assert.equal(timeline.plannedDeliveryDate, '2028-08-23')
  assert.equal(timeline.estimatedDueDate, '2028-09-06')
})

test('profile start-trying date replaces legacy goals date and can be explicitly cleared', () => {
  const data = defaultData()
  data.goals2027 = { tryingDate: '2027-01-05', createdOn: '2026-12-30' }
  assert.equal(pregnancyTimeline(data, '2027-01-01').tryingCountdownDays, 4)
  data.profile.startTryingDate = '2027-01-10'
  assert.equal(pregnancyTimeline(data, '2027-01-01').tryingCountdownDays, 9)
  data.profile.startTryingDate = ''
  assert.equal(pregnancyTimeline(data, '2027-01-01').startTryingDate, undefined)
  assert.equal(pregnancyTimeline(data, '2027-01-01').tryingCountdownDays, undefined)
})

test('date validation accepts missing dates and rejects impossible dates and future actual periods', () => {
  assert.equal(validatePregnancyDates({}), undefined)
  assert.equal(validatePregnancyDates({ plannedConceptionDate: '2028-02-29' }), undefined)
  assert.match(validatePregnancyDates({ plannedConceptionDate: '2027-02-29' })!, /valid calendar date/)
  assert.match(validatePregnancyDates({ lastMenstrualPeriodDate: '2027-01-02' }, '2027-01-01')!, /cannot be in the future/)
})

test('an entered last-period date can produce a fertile-window estimate without duplicate logs', () => {
  const data = defaultData()
  data.profile.lastMenstrualPeriodDate = '2026-12-01'
  data.profile.cycleLengthDays = 28
  const estimate = cycleEstimate(data, '2026-12-02')
  assert.equal(estimate?.status, 'estimated')
  if (estimate?.status === 'estimated') {
    assert.equal(estimate.fertileStart, '2026-12-10')
    assert.equal(estimate.ovulation, '2026-12-15')
  }
  data.kind = 'male'
  assert.equal(pregnancyTimeline(data).lastMenstrualPeriodDate, undefined)
})

test('weekly and daily calorie totals ignore future and invalid entries while preserving logged zero', () => {
  const data = defaultData()
  data.logs = [
    { date: '2027-01-03', caloriesBurned: 1000, symptoms: [], supplements: [] },
    { date: '2027-01-04', exerciseMin: 30, caloriesBurned: 200, symptoms: [], supplements: [] },
    { date: '2027-01-06', exerciseMin: 0, caloriesBurned: 0, symptoms: [], supplements: [] },
    { date: '2027-01-07', caloriesBurned: 800, symptoms: [], supplements: [] },
    { date: '2027-01-05', caloriesBurned: -10, symptoms: [], supplements: [] },
  ]
  const activity = weeklyActivity(data, '2027-01-06')
  assert.equal(activity.exerciseMin, 30)
  assert.equal(activity.caloriesBurned, 200)
  assert.equal(activity.todayCaloriesBurned, 0)
  assert.equal(activity.todayExerciseMin, 0)
  assert.equal(weeklyActivity(data, '2027-01-11').caloriesBurned, undefined)
  assert.equal(weeklyActivity(data, '2027-01-11').todayCaloriesBurned, undefined)
})

test('profile dates and calorie logs survive normal loading and drive status and milestones', () => {
  const data = defaultData()
  data.profile.startTryingDate = '2027-04-01'
  data.profile.plannedConceptionDate = '2027-05-01'
  data.profile.lastMenstrualPeriodDate = '2026-12-01'
  data.logs = [{ date: today(), exerciseMin: 30, caloriesBurned: 150, symptoms: [], supplements: [] }]
  const restored = mergeData(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(restored.profile, data.profile)
  assert.deepEqual(restored.logs, data.logs)
  assert.equal(pregnancyTargetDate(data), '2027-04-01')
  assert.ok(autoMilestones(data).some((m) => m.date === '2027-04-01' && m.title === 'Planned start of trying'))
  assert.match(renderToStaticMarkup(createElement(Status, { data, update: () => {} })), /2027-04-01/)
  assert.ok(autoMilestones(data).some((m) => m.date === '2027-03-02' && m.title === 'Review vaccinations & medications'))
  data.profile.phase = 'pregnancy'
  data.profile.lastMenstrualPeriodDate = '2026-12-18'
  assert.equal(pregnancyTargetDate(data), '2027-09-24')
  assert.ok(autoMilestones(data).some((m) => m.date === '2027-05-07' && m.title.startsWith('Week 20:')))
})

test('timeline and daily activity are visible before a 2027 goal plan is created', () => {
  const data = defaultData()
  data.profile.plannedConceptionDate = '2027-01-01'
  data.profile.lastMenstrualPeriodDate = '2026-12-18'
  data.logs = [{ date: today(), exerciseMin: 30, caloriesBurned: 150, symptoms: [], supplements: [] }]
  const timeline = renderToStaticMarkup(createElement(PregnancyTimeline, { data, asOf: '2026-12-30' }))
  assert.match(timeline, /2027-09-24/)
  assert.match(timeline, /conception \+ 38 weeks/)
  assert.match(timeline, /last period \+ 40 weeks/)
  assert.match(timeline, /not confirmed pregnancy/)
  const goals = renderToStaticMarkup(createElement(Goals2027, { data, update: () => {} }))
  assert.match(goals, /Pregnancy timeline/)
  assert.match(goals, /30 workout minutes/)
  assert.match(goals, /150 kcal burned/)
  const daily = renderToStaticMarkup(createElement(DailyLogView, { data, update: () => {} }))
  assert.match(daily, /Calories burned \(kcal\)/)
  assert.match(daily, /min="0" value="150"/)
  assert.match(renderToStaticMarkup(createElement(Activity, { data, update: () => {} })), /kcal burned today/)
})
