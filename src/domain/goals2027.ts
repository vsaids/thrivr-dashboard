import { today, type AppData, type PregnancyPlan2027 } from './data'
import { latestWeight } from './preparation'
import { pregnancyTimeline } from './pregnancy'

const DAY = 864e5
const dateMs = (date: string) => Date.parse(`${date}T00:00:00Z`)
const percent = (value: number) => Math.min(100, Math.max(0, value))

export function validateGoals2027(plan: Pick<PregnancyPlan2027, 'weeklyExerciseMin' | 'targetWeightKg'>): string | undefined {
  if (plan.weeklyExerciseMin !== undefined && (!Number.isSafeInteger(plan.weeklyExerciseMin) || plan.weeklyExerciseMin <= 0))
    return 'Enter a positive whole number of workout minutes per week, or leave it blank.'
  if (plan.targetWeightKg !== undefined && (!Number.isFinite(plan.targetWeightKg) || plan.targetWeightKg <= 0))
    return 'Enter a positive target weight, or leave it blank.'
}

export function weeklyActivity(data: AppData, asOf = today()) {
  const day = new Date(dateMs(asOf)).getUTCDay()
  const weekStart = new Date(dateMs(asOf) - ((day + 6) % 7) * DAY).toISOString().slice(0, 10)
  const logs = data.logs.filter((l) => l.date >= weekStart && l.date <= asOf)
  const total = (key: 'exerciseMin' | 'caloriesBurned', currentDay = false) => {
    const values = logs.filter((l) => (!currentDay || l.date === asOf) && l[key] !== undefined && Number.isFinite(l[key]) && l[key]! >= 0).map((l) => l[key]!)
    return values.length ? values.reduce((sum, value) => sum + value, 0) : undefined
  }
  return {
    weekStart,
    exerciseMin: total('exerciseMin') ?? 0,
    caloriesBurned: total('caloriesBurned'),
    todayExerciseMin: total('exerciseMin', true),
    todayCaloriesBurned: total('caloriesBurned', true),
  }
}

export function goals2027Progress(data: AppData, asOf = today()) {
  const plan = data.goals2027
  if (!plan) return null
  const activity = weeklyActivity(data, asOf)
  const currentWeightKg = latestWeight(data, asOf)?.weightKg
  const startingWeightKg = plan.startingWeightKg ?? [...data.logs]
    .filter((l) => l.date >= plan.createdOn && l.date <= asOf && l.weightKg !== undefined && Number.isFinite(l.weightKg) && l.weightKg > 0)
    .sort((a, b) => a.date.localeCompare(b.date))[0]?.weightKg
  const weightLossKg = currentWeightKg !== undefined && startingWeightKg !== undefined ? startingWeightKg - currentWeightKg : undefined
  const desiredLossKg = startingWeightKg !== undefined && plan.targetWeightKg !== undefined ? startingWeightKg - plan.targetWeightKg : undefined
  return {
    countdownDays: pregnancyTimeline(data, asOf).tryingCountdownDays,
    ...activity,
    workoutPercent: plan.weeklyExerciseMin ? percent(activity.exerciseMin / plan.weeklyExerciseMin * 100) : undefined,
    currentWeightKg,
    startingWeightKg,
    weightLossKg,
    weightPercent: data.profile.phase === 'preconception' && weightLossKg !== undefined && desiredLossKg !== undefined && desiredLossKg > 0
      ? percent(weightLossKg / desiredLossKg * 100)
      : undefined,
  }
}
