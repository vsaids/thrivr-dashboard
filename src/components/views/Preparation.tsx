import { useState, type FormEvent } from 'react'
import { today, uid, type AppData } from '../../domain/data'
import { cycleEstimate, latestWeight } from '../../domain/preparation'

export function CycleSummary({ data }: { data: AppData }) {
  const estimate = cycleEstimate(data)
  if (!estimate) return <p className="muted">Estimates are available during preconception for female profiles. Mark period days in Daily log; log at least two period starts, or enter your usual cycle length in Edit profile with one logged period. Click your name at the bottom of the sidebar to edit your profile.</p>
  if (estimate.status === 'irregular') return <p className="muted">Logged cycles vary or fall outside the range used by this estimator. Calendar predictions are withheld; discuss cycle tracking with your clinician.</p>
  if (estimate.status === 'outdated') return <p className="muted">The estimated next period date has passed. Log your next period when it occurs. If pregnancy is possible, consider a pregnancy test and follow up with your clinician.</p>
  return <>
    <div className="stats">
      <div><b>{estimate.length}</b><span>cycle days ({estimate.source})</span></div>
      <div><b>{estimate.nextPeriod}</b><span>estimated next period</span></div>
      <div><b>{estimate.ovulation}</b><span>estimated ovulation</span></div>
    </div>
    <p>Estimated fertile window: <b>{estimate.fertileStart} to {estimate.fertileEnd}</b>.</p>
    <p className="muted">Calendar estimates cannot confirm ovulation and may be wrong even with regular cycles. Do not use them as contraception. Ovulation tests and clinician guidance can help; temperature changes are retrospective clues, not confirmation.</p>
  </>
}

export function Preparation({ data, update }: { data: AppData; update: (fn: (d: AppData) => AppData) => void }) {
  const [name, setName] = useState('')
  const [instructions, setInstructions] = useState('')
  const [error, setError] = useState('')
  const weight = latestWeight(data)
  const goal = data.profile.targetWeightKg
  const addMedication = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || !instructions.trim()) {
      setError('Enter the medication name and your clinician or label instructions.')
      return
    }
    if (data.medications?.some((m) => m.name.toLowerCase() === name.trim().toLowerCase())) {
      setError('This medication is already in your list.')
      return
    }
    update((d) => ({ ...d, medications: [...(d.medications ?? []), { id: uid(), name: name.trim(), instructions: instructions.trim() }] }))
    setName(''); setInstructions(''); setError('')
  }
  const remove = (id: string) => {
    if (!window.confirm('Remove this medication and its taken checkmarks from your logs?')) return
    update((d) => ({
      ...d, medications: d.medications?.filter((m) => m.id !== id),
      logs: d.logs.map((l) => ({ ...l, medicationsTaken: l.medicationsTaken?.filter((m) => m !== id) })),
    }))
  }
  return <>
    <section className="card">
      <h2>{data.profile.displayName ? `${data.profile.displayName}'s preparation` : 'Preconception preparation'}</h2>
      <p className="muted">Tracking and general education only, not a fertility diagnosis or treatment plan. Arrange a preconception visit to review nutrition, medications, supplements, vaccinations, and any health conditions.</p>
      <h3>Weight & habits</h3>
      <p>{weight ? `Latest weight: ${weight.weightKg} kg on ${weight.date}.` : 'Click your name at the bottom of the sidebar to add your current weight and height, then record progress in Daily log.'}</p>
      {data.profile.phase === 'preconception' && goal !== undefined && <p>Agreed goal: {goal} kg.{weight && ` Difference from goal: ${(weight.weightKg! - goal).toFixed(1)} kg.`}</p>}
      <p className="muted">{data.profile.phase === 'pregnancy' ? 'During pregnancy, discuss appropriate weight gain and activity with your prenatal clinician; do not pursue a weight-loss plan here.' : 'Focus on sustainable eating, activity, and sleep rather than rapid weight loss. Weight goals need individual clinical advice.'}</p>
      <h3>Food & daily routine</h3>
      <p>Build balanced meals with vegetables, fruit, whole grains, protein, and healthy fats. Use Daily log for food notes, water, activity, sleep, and supplements; use Checklist for agreed preparation tasks.</p>
      <p className="muted">Do not start or stop medication or supplements based on this app. Review all prescriptions, over-the-counter products, and supplements with your clinician before trying to conceive.</p>
      {data.logs.find((l) => l.date === today())?.foodNotes && <p>Today's food notes: {data.logs.find((l) => l.date === today())?.foodNotes}</p>}
    </section>
    {data.kind === 'female' && data.profile.phase === 'preconception' && <section className="card"><h2>Periods & fertile window</h2><CycleSummary data={data} /></section>}
    <section className="card">
      <h2>My medication list</h2>
      <p className="muted">Record instructions already provided by your clinician or pharmacist. Mark medications taken in Daily log. This list does not check interactions, recommend doses, or send reminders.</p>
      <ul className="tasks">{(data.medications ?? []).map((m) => <li key={m.id}><span><b>{m.name}</b> - {m.instructions}</span><button className="danger" onClick={() => remove(m.id)}>Remove {m.name}</button></li>)}</ul>
      <form onSubmit={addMedication}>
        <div className="grid">
          <label>Medication name<input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Prescribed / label instructions<input required maxLength={500} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></label>
        </div>
        <button type="submit">Add medication</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  </>
}
