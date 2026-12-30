import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defaultData, mergeData, type AppData } from '../src/domain/data'
import { goals2027Progress, validateGoals2027 } from '../src/domain/goals2027'
import { Goals2027 } from '../src/components/views/Goals2027'

function planned(): AppData {
  return {
    ...defaultData(),
    goals2027: { tryingDate: '2027-06-01', weeklyExerciseMin: 120, targetWeightKg: 75, startingWeightKg: 85, createdOn: '2026-12-30' },
  }
}

test('countdown uses calendar days across years, with today and elapsed states', () => {
  const data = planned()
  data.goals2027!.tryingDate = '2027-01-01'
  assert.equal(goals2027Progress(data, '2026-12-30')?.countdownDays, 2)
  assert.equal(goals2027Progress(data, '2027-01-01')?.countdownDays, 0)
  assert.equal(goals2027Progress(data, '2027-01-02')?.countdownDays, -1)
})

test('weekly workouts count Monday through today and reset on the next Monday', () => {
  const data = planned()
  data.logs = [
    { date: '2027-01-03', exerciseMin: 100, symptoms: [], supplements: [] },
    { date: '2027-01-04', exerciseMin: 30, symptoms: [], supplements: [] },
    { date: '2027-01-06', exerciseMin: 30, symptoms: [], supplements: [] },
    { date: '2027-01-07', exerciseMin: 60, symptoms: [], supplements: [] },
    { date: '2027-01-06', exerciseMin: -10, symptoms: [], supplements: [] },
  ]
  const progress = goals2027Progress(data, '2027-01-06')
  assert.equal(progress?.weekStart, '2027-01-04')
  assert.equal(progress?.exerciseMin, 60)
  assert.equal(progress?.workoutPercent, 50)
  assert.equal(goals2027Progress(data, '2027-01-11')?.exerciseMin, 0)
  data.goals2027!.weeklyExerciseMin = 30
  assert.equal(goals2027Progress(data, '2027-01-06')?.workoutPercent, 100)
})

test('weight progress uses the saved baseline, latest nonfuture weight and clamped percentages', () => {
  const data = planned()
  data.logs = [
    { date: '2027-01-01', weightKg: 82, symptoms: [], supplements: [] },
    { date: '2027-01-04', weightKg: 80, symptoms: [], supplements: [] },
    { date: '2027-01-08', weightKg: 70, symptoms: [], supplements: [] },
  ]
  const progress = goals2027Progress(data, '2027-01-06')
  assert.equal(progress?.currentWeightKg, 80)
  assert.equal(progress?.startingWeightKg, 85)
  assert.equal(progress?.weightLossKg, 5)
  assert.equal(progress?.weightPercent, 50)
  assert.equal(goals2027Progress(data, '2027-01-09')?.weightPercent, 100)
  data.logs.push({ date: '2027-01-05', weightKg: 86, symptoms: [], supplements: [] })
  assert.equal(goals2027Progress(data, '2027-01-06')?.weightPercent, 0)
})

test('a plan without an initial weight uses the first valid measurement after creation', () => {
  const data = planned()
  delete data.goals2027!.startingWeightKg
  data.logs = [
    { date: '2026-12-01', weightKg: 95, symptoms: [], supplements: [] },
    { date: '2027-01-03', weightKg: 90, symptoms: [], supplements: [] },
    { date: '2027-01-05', weightKg: 85, symptoms: [], supplements: [] },
  ]
  assert.equal(goals2027Progress(data, '2027-01-06')?.startingWeightKg, 90)
  assert.equal(goals2027Progress(data, '2027-01-06')?.weightLossKg, 5)
})

test('missing targets and measurements do not fabricate progress; no weight-loss percentage outside preconception', () => {
  const data = planned()
  delete data.goals2027!.weeklyExerciseMin
  delete data.goals2027!.startingWeightKg
  assert.equal(goals2027Progress(data, '2027-01-06')?.workoutPercent, undefined)
  assert.equal(goals2027Progress(data, '2027-01-06')?.weightPercent, undefined)
  data.goals2027!.startingWeightKg = 85
  data.logs = [{ date: '2027-01-05', weightKg: 80, symptoms: [], supplements: [] }]
  for (const phase of ['pregnancy', 'postpartum'] as const) {
    data.profile.phase = phase
    assert.equal(goals2027Progress(data, '2027-01-06')?.weightPercent, undefined)
  }
  data.profile.phase = 'preconception'
  data.goals2027!.targetWeightKg = 85
  assert.equal(goals2027Progress(data, '2027-01-06')?.weightPercent, undefined)
})

test('plan validation rejects invalid targets without inventing defaults', () => {
  assert.equal(validateGoals2027({}), undefined)
  for (const weeklyExerciseMin of [0, -1, 1.5, Infinity, NaN]) {
    assert.match(validateGoals2027({ weeklyExerciseMin })!, /positive whole number/)
  }
  for (const targetWeightKg of [0, -1, Infinity, NaN]) {
    assert.match(validateGoals2027({ targetWeightKg })!, /positive target weight/)
  }
})

test('each saved plan survives normal account-data loading without changing profile settings', () => {
  const data = planned()
  const restored = mergeData(JSON.parse(JSON.stringify(data)))
  assert.deepEqual(restored.goals2027, data.goals2027)
  assert.deepEqual(restored.profile, data.profile)
  assert.equal(mergeData(defaultData()).goals2027, undefined)
})

test('the new screen offers a pregnancy plan with countdown and workout targets', () => {
  const render = (data: AppData) => renderToStaticMarkup(createElement(Goals2027, { data, update: () => {} }))
  const empty = render(defaultData())
  assert.match(empty, /Create pregnancy plan/)
  assert.match(empty, /Pregnancy timeline/)
  assert.doesNotMatch(empty, /type="date"/)
  assert.match(empty, /Weekly workout target/)
  assert.match(empty, /Weight-loss target/)
  assert.doesNotMatch(empty, /Weekly workout target progress/)
  const data = planned()
  assert.match(render(data), /Save pregnancy plan/)
  assert.match(render(data), /days to go/)
  assert.match(render(data), /Workouts/)
  data.profile.phase = 'pregnancy'
  const pregnant = render(data)
  assert.doesNotMatch(pregnant, /Weight-loss target \(goal weight|aria-label="Weight-loss target progress"/)
  assert.match(pregnant, /Weight-loss tracking is paused/)
})
