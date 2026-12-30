import { useState, type FormEvent } from 'react'
import { changeKind, today, type AppData, type Kind } from '../../domain/data'
import { latestWeight } from '../../domain/preparation'
import { validatePregnancyDates } from '../../domain/pregnancy'

export function ProfileView({ data, update }: { data: AppData; update: (fn: (d: AppData) => AppData) => void }) {
  const [name, setName] = useState(data.profile.displayName ?? '')
  const [kind, setKind] = useState<Kind | ''>(data.profile.completed ? data.kind : '')
  const [birthYear, setBirthYear] = useState(data.profile.completed ? String(data.profile.birthYear) : '')
  const [currentYear] = useState(() => new Date().getFullYear())
  const [height, setHeight] = useState(String(data.profile.heightCm ?? ''))
  const [weight, setWeight] = useState(String(latestWeight(data)?.weightKg ?? ''))
  const [cycleLength, setCycleLength] = useState(String(data.profile.cycleLengthDays ?? ''))
  const [startTryingDate, setStartTryingDate] = useState(data.profile.startTryingDate ?? data.goals2027?.tryingDate ?? '')
  const [plannedConceptionDate, setPlannedConceptionDate] = useState(data.profile.plannedConceptionDate ?? '')
  const [lastMenstrualPeriodDate, setLastMenstrualPeriodDate] = useState(data.profile.lastMenstrualPeriodDate ?? '')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const optional = (v: string) => v === '' ? undefined : Number(v)
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (kind === '') {
      setError('Choose your sex for health tracking.')
      return
    }
    if ([height, weight].some((v) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) <= 0))) {
      setError('Height and weight must be positive numbers.')
      return
    }
    const dateError = validatePregnancyDates({ startTryingDate, plannedConceptionDate, lastMenstrualPeriodDate: kind === 'female' ? lastMenstrualPeriodDate : undefined })
    if (dateError) { setError(dateError); return }
    const weightChanged = optional(weight) !== latestWeight(data)?.weightKg
    update((d) => {
      const next = changeKind(d, kind)
      const existing = d.logs.find((l) => l.date === today())
      return {
        ...next,
        profile: {
          ...d.profile, completed: true, displayName: name.trim(), birthYear: Number(birthYear),
          heightCm: optional(height),
          cycleLengthDays: optional(cycleLength),
          startTryingDate, plannedConceptionDate,
          ...(kind === 'female' ? { lastMenstrualPeriodDate } : {}),
        },
        logs: weightChanged && weight !== ''
          ? [...d.logs.filter((l) => l.date !== today()), { date: today(), symptoms: [], supplements: [], ...existing, weightKg: Number(weight) }].sort((a, b) => a.date.localeCompare(b.date))
          : d.logs,
      }
    })
    setError('')
    setSubmitted(true)
  }
  return (
    <section className="card">
      <h2>Edit profile</h2>
      {!data.profile.completed && <p role="status">Welcome! Your account is ready. Set up your own health details here before starting your tracking.</p>}
      <p className="muted">This health profile belongs only to your signed-in account. Your partner uses their own account.</p>
      <form onSubmit={save} onChange={() => setSubmitted(false)}>
        <div className="grid">
          <label>Display name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
          <label>Sex for health tracking<select required value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="" disabled>Choose sex</option><option value="female">Female</option><option value="male">Male</option></select></label>
          <label>Birth year<input type="number" required min={1900} max={currentYear} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} /></label>
          <label>Height (cm)<input type="number" min={1} step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
          <label>Current weight (kg)<input type="number" min={0.1} step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
          {kind === 'female' && data.profile.phase === 'preconception' && <label>Usual cycle length (days, optional)<input type="number" min={15} max={60} step={1} value={cycleLength} onChange={(e) => setCycleLength(e.target.value)} /></label>}
        </div>
        <h3>Pregnancy planning dates</h3>
        <div className="grid">
          <label>Planned start of trying<input type="date" value={startTryingDate} onChange={(e) => setStartTryingDate(e.target.value)} /></label>
          <label>Planned conception date<input type="date" value={plannedConceptionDate} onChange={(e) => setPlannedConceptionDate(e.target.value)} /></label>
          {kind === 'female' && <label>First day of last menstrual period<input type="date" max={today()} value={lastMenstrualPeriodDate} onChange={(e) => setLastMenstrualPeriodDate(e.target.value)} /></label>}
        </div>
        <p className="muted">These are separate dates. Dashboard and Health / 2027 Goals show countdowns and delivery estimates from them. Dates do not confirm pregnancy; your clinician confirms the due date.</p>
        <p className="muted">Changing sex updates tracking options and the standard checklist; custom tasks and completed history are kept. A changed current weight is recorded in today's daily log. Clear or correct weight entries in Daily log.</p>
        <p className="muted">The app does not prescribe weight loss, calorie targets, or medication. Cycle length is used only until enough periods are logged.</p>
        <button type="submit">Save profile</button>
        {submitted && <p role="status">Profile updated. Changes sync to your account; any save failure appears above.</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  )
}
