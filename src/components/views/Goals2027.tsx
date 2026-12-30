import { useEffect, useState, type FormEvent } from 'react'
import { today, type AppData } from '../../domain/data'
import { goals2027Progress, validateGoals2027, weeklyActivity } from '../../domain/goals2027'
import { latestWeight } from '../../domain/preparation'
import { PregnancyTimeline } from '../shared/PregnancyTimeline'

export function Goals2027({ data, update }: { data: AppData; update: (fn: (d: AppData) => AppData) => void }) {
  const [weeklyExercise, setWeeklyExercise] = useState(String(data.goals2027?.weeklyExerciseMin ?? ''))
  const [targetWeight, setTargetWeight] = useState(String(data.goals2027?.targetWeightKg ?? ''))
  const [asOf, setAsOf] = useState(today)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    const timer = setInterval(() => setAsOf(today()), 60000)
    return () => clearInterval(timer)
  }, [])
  const preconception = data.profile.phase === 'preconception'
  const progress = goals2027Progress(data, asOf)
  const activity = progress ?? weeklyActivity(data, asOf)
  const plan = data.goals2027
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const draft = {
      weeklyExerciseMin: weeklyExercise === '' ? undefined : Number(weeklyExercise),
      targetWeightKg: preconception ? (targetWeight === '' ? undefined : Number(targetWeight)) : plan?.targetWeightKg,
    }
    const message = validateGoals2027(draft)
    if (message) { setError(message); return }
    update((d) => ({
      ...d,
      goals2027: {
        ...d.goals2027,
        ...draft,
        createdOn: d.goals2027?.createdOn ?? today(),
        startingWeightKg: d.goals2027 ? goals2027Progress(d)?.startingWeightKg : latestWeight(d)?.weightKg,
      },
    }))
    setError('')
    setSubmitted(true)
  }
  return <>
    <section className="card">
      <h2>2027 Goals</h2>
      <h3>Pregnancy plan</h3>
      <p>Set personal preparation targets here. Manage your start-trying date, planned conception date and last period in Edit profile. Each account has its own plan.</p>
      <p className="muted">Agree on appropriate weight and activity goals with your clinician. Do not pursue weight loss if you are pregnant or might be pregnant. This plan is not medical advice or a prediction of pregnancy.</p>
      <form onSubmit={save} onChange={() => setSubmitted(false)}>
        <div className="grid">
          <label>Weekly workout target (minutes, optional)<input type="number" min={1} step={1} value={weeklyExercise} onChange={(e) => setWeeklyExercise(e.target.value)} /></label>
          {preconception && <label>Weight-loss target (goal weight in kg, optional)<input type="number" min={0.1} step="0.1" value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} /></label>}
        </div>
        <button type="submit">{plan ? 'Save pregnancy plan' : 'Create pregnancy plan'}</button>
        {error && <p role="alert">{error}</p>}
        {submitted && <p role="status">Plan updated. Changes sync to your account; any save failure appears above.</p>}
      </form>
    </section>
    <section className="card"><PregnancyTimeline data={data} asOf={asOf} /></section>
      <section className="card">
        <h3>Workouts</h3>
        <p>Today: {activity.todayExerciseMin !== undefined ? `${activity.todayExerciseMin} workout minutes` : 'workout time not logged'}; {activity.todayCaloriesBurned !== undefined ? `${activity.todayCaloriesBurned} kcal burned` : 'calories burned not logged'}.</p>
        <p><b>{activity.exerciseMin}</b> minutes logged this week{plan?.weeklyExerciseMin !== undefined && ` / ${plan.weeklyExerciseMin} minute target`}.</p>
        <p>{activity.caloriesBurned !== undefined ? `${activity.caloriesBurned} kcal burned this week.` : 'No calories burned logged this week.'}</p>
        {progress?.workoutPercent !== undefined ? <><progress max={100} value={progress.workoutPercent} aria-label="Weekly workout target progress" /><p>{progress.workoutPercent.toFixed(0)}% of weekly target</p></> : <p className="muted">Set a weekly target above to track progress.</p>}
        <p className="muted">Monday through today ({activity.weekStart} to {asOf}). Record Exercise (min) and Calories burned (kcal) in LifeStyle / Daily log; future entries are not counted. Calories burned are self-reported estimates, not a calorie-intake or weight-loss prescription.</p>
      </section>
    {plan && progress ? <>
      <section className="card">
        <h3>Weight-loss preparation</h3>
        {!preconception ? <p className="muted">Weight-loss tracking is paused outside preconception. Discuss weight and activity with your clinician during pregnancy or postpartum.</p> : <>
          {progress.currentWeightKg !== undefined ? <p>Latest weight: <b>{progress.currentWeightKg} kg</b>.</p> : <p className="muted">Add your weight through Edit profile or Daily log to see progress.</p>}
          {plan.targetWeightKg !== undefined ? <p>Goal weight: <b>{plan.targetWeightKg} kg</b>.</p> : <p className="muted">Set an agreed goal weight above to track progress.</p>}
          {progress.startingWeightKg !== undefined && <p>Starting weight: {progress.startingWeightKg} kg.{progress.weightLossKg !== undefined && ` Change: ${(-progress.weightLossKg).toFixed(1)} kg.`}</p>}
          {progress.weightPercent !== undefined && <><progress max={100} value={progress.weightPercent} aria-label="Weight-loss target progress" /><p>{progress.weightPercent.toFixed(0)}% of planned weight change</p></>}
          {plan.targetWeightKg !== undefined && progress.startingWeightKg !== undefined && plan.targetWeightKg >= progress.startingWeightKg && <p className="muted">Your target is at or above your starting weight, so no weight-loss percentage is calculated.</p>}
          <p className="muted">Starting weight uses your latest measurement when the plan is created, or your first weight log afterwards. Updating targets keeps this baseline. No recommended loss rate or calorie target is calculated.</p>
        </>}
      </section>
    </> : <section className="card"><p>Create your pregnancy plan above to see your countdown and progress.</p></section>}
  </>
}
