import { useState, type FormEvent } from 'react'
import { changeKind, today, type AppData, type Kind, type Phase } from '../../domain/data'
import { latestWeight } from '../../domain/preparation'
import { PHASE_LABEL } from '../shared/labels'

export function ProfileView({ data, update }: { data: AppData; update: (fn: (d: AppData) => AppData) => void }) {
  const [name, setName] = useState(data.profile.displayName ?? '')
  const [kind, setKind] = useState<Kind | ''>(data.profile.completed ? data.kind : '')
  const [birthYear, setBirthYear] = useState(data.profile.completed ? String(data.profile.birthYear) : '')
  const [currentYear] = useState(() => new Date().getFullYear())
  const [height, setHeight] = useState(String(data.profile.heightCm ?? ''))
  const [weight, setWeight] = useState(String(latestWeight(data)?.weightKg ?? ''))
  const [targetWeight, setTargetWeight] = useState(String(data.profile.targetWeightKg ?? ''))
  const [phase, setPhase] = useState<Phase>(data.profile.phase)
  const [targetDate, setTargetDate] = useState(data.profile.targetDate)
  const [cycleLength, setCycleLength] = useState(String(data.profile.cycleLengthDays ?? ''))
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const optional = (v: string) => v === '' ? undefined : Number(v)
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (kind === '') {
      setError('Choose your sex for health tracking.')
      return
    }
    if ([height, weight, targetWeight].some((v) => v !== '' && (!Number.isFinite(Number(v)) || Number(v) <= 0))) {
      setError('Height and weights must be positive numbers.')
      return
    }
    const weightChanged = optional(weight) !== latestWeight(data)?.weightKg
    update((d) => {
      const next = changeKind(d, kind)
      const existing = d.logs.find((l) => l.date === today())
      return {
        ...next,
        profile: {
          ...d.profile, completed: true, displayName: name.trim(), birthYear: Number(birthYear),
          heightCm: optional(height), targetWeightKg: optional(targetWeight), phase, targetDate,
          cycleLengthDays: optional(cycleLength),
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
      <h2>My profile</h2>
      {!data.profile.completed && <p role="status">Welcome! Your account is ready. Set up your own health details here before starting your tracking.</p>}
      <p className="muted">This health profile belongs only to your signed-in account. Your partner uses their own account.</p>
      <form onSubmit={save} onChange={() => setSubmitted(false)}>
        <div className="grid">
          <label>Display name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
          <label>Sex for health tracking<select required value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="" disabled>Choose sex</option><option value="female">Female</option><option value="male">Male</option></select></label>
          <label>Birth year<input type="number" required min={1900} max={currentYear} value={birthYear} onChange={(e) => setBirthYear(e.target.value)} /></label>
          <label>Height (cm)<input type="number" min={1} step="0.1" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
          <label>Current weight (kg)<input type="number" min={0.1} step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
          {phase === 'preconception' && <label>Agreed weight goal (kg, optional)<input type="number" min={0.1} step="0.1" value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} /></label>}
          <label>Phase<select value={phase} onChange={(e) => setPhase(e.target.value as Phase)}>{(Object.keys(PHASE_LABEL) as Phase[]).map((p) => <option key={p} value={p}>{PHASE_LABEL[p]}</option>)}</select></label>
          <label>{phase === 'preconception' ? 'Planned conception date' : phase === 'pregnancy' ? 'Due date' : 'Delivery date'}<input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></label>
          {kind === 'female' && phase === 'preconception' && <label>Usual cycle length (days, optional)<input type="number" min={15} max={60} step={1} value={cycleLength} onChange={(e) => setCycleLength(e.target.value)} /></label>}
        </div>
        <p className="muted">Changing sex updates tracking options and the standard checklist; custom tasks and completed history are kept. A changed current weight is recorded in today's daily log. Clear or correct weight entries in Daily log.</p>
        <p className="muted">Agree on weight goals with your clinician. The app does not prescribe weight loss, calorie targets, or medication. Cycle length is used only until enough periods are logged.</p>
        <button type="submit">Save profile</button>
        {submitted && <p role="status">Profile updated. Changes sync to your account; any save failure appears above.</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  )
}
