import { useEffect, useRef, useState } from 'react'
import { type AppData, type DailyLog, type DocMeta } from '../../domain/data'
import { latestWeight } from '../../domain/preparation'
import { weeklyActivity } from '../../domain/goals2027'
import { PregnancyTimeline } from '../shared/PregnancyTimeline'

const LOG_LABELS: Record<keyof DailyLog, string> = {
  date: 'Date', weightKg: 'Weight (kg)', sys: 'BP systolic', dia: 'BP diastolic', restingHr: 'Resting heart rate',
  bbtC: 'Basal temperature (C)', sleepHrs: 'Sleep (hours)', mood: 'Mood', energy: 'Energy', waterL: 'Water (L)',
  exerciseMin: 'Workout minutes', caloriesBurned: 'Calories burned (kcal)', period: 'Period', ejac: 'Ejaculations',
  notes: 'Notes', foodNotes: 'Food notes', medicationsTaken: 'Medications taken', symptoms: 'Symptoms', supplements: 'Supplements',
}

export function ReadOnlyPartner({ data, name, email, loadFile }: {
  data: AppData; name: string; email: string; loadFile: (id: string) => Promise<Blob>
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])
  const activity = weeklyActivity(data)
  const open = async (doc: DocMeta, download: boolean) => {
    setBusy(doc.id)
    setError('')
    try {
      const file = await loadFile(doc.id)
      const url = URL.createObjectURL(file)
      urls.current.push(url)
      if (download || !/^(application\/pdf|image\/(png|jpe?g|gif|webp))$/.test(file.type)) {
        const a = document.createElement('a')
        a.href = url; a.download = doc.name; a.click()
      } else window.open(url, '_blank', 'noopener')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open this shared document.')
    } finally { setBusy('') }
  }
  return <>
    <section className="card">
      <h2>{data.profile.displayName || name}'s data</h2>
      <p role="status">Read-only partner view. You cannot change your partner's profile, logs, goals, tasks, bills or files.</p>
      <dl>
        <dt>Email</dt><dd>{email}</dd>
        <dt>Date of birth</dt><dd>{data.profile.dob || `Birth year: ${data.profile.birthYear}`}</dd>
        <dt>Sex</dt><dd>{data.kind}</dd>
        <dt>Phone</dt><dd>{data.profile.phone || 'Not entered'}</dd>
        <dt>Height</dt><dd>{data.profile.heightCm !== undefined ? `${data.profile.heightCm} cm` : 'Not entered'}</dd>
        <dt>Latest weight</dt><dd>{latestWeight(data)?.weightKg ?? 'Not entered'} kg</dd>
        <dt>Phase</dt><dd>{data.profile.phase}</dd>
        <dt>Usual cycle length</dt><dd>{data.profile.cycleLengthDays ?? 'Not entered'}</dd>
        <dt>Weekly workouts</dt><dd>{activity.exerciseMin} minutes; {activity.caloriesBurned ?? 'unlogged'} kcal burned</dd>
        <dt>2027 workout goal</dt><dd>{data.goals2027?.weeklyExerciseMin ?? 'Not set'}</dd>
        <dt>2027 weight goal</dt><dd>{data.goals2027?.targetWeightKg ?? 'Not set'}</dd>
        <dt>2027 starting weight</dt><dd>{data.goals2027?.startingWeightKg ?? 'Not entered'}</dd>
        <dt>2027 plan created</dt><dd>{data.goals2027?.createdOn ?? 'Not set'}</dd>
        <dt>Legacy target date</dt><dd>{data.profile.targetDate || 'Not set'}</dd>
        <dt>Legacy weight goal</dt><dd>{data.profile.targetWeightKg ?? 'Not set'}</dd>
        <dt>Sleep target</dt><dd>{data.config.sleepTarget} hours</dd>
        <dt>Supplement target</dt><dd>{data.config.supplementTarget}</dd>
      </dl>
      <PregnancyTimeline data={data} readOnly />
      <h3>Medications</h3>
      <ul>{(data.medications ?? []).map((m) => <li key={m.id}>{m.name}: {m.instructions}</li>)}</ul>
      <h3>Supplement plan</h3>
      <ul>{Object.entries(data.config.supplementPlan ?? {}).map(([label, plan]) => <li key={label}>{label}: {plan.dose}, {plan.perWeek} times per week</li>)}</ul>
    </section>
    <section className="card">
      <h3>Daily logs</h3>
      {!data.logs.length && <p>No daily logs entered.</p>}
      {[...data.logs].sort((a, b) => b.date.localeCompare(a.date)).map((log) => (
        <details key={log.date}>
          <summary>{log.date}</summary>
          <dl>{(Object.keys(log) as (keyof DailyLog)[]).filter((key) => log[key] !== undefined).map((key) => {
            const value = log[key]
            const text = Array.isArray(value) ? (key === 'medicationsTaken' ? value.map((id) => data.medications?.find((m) => m.id === id)?.name ?? id) : value).join(', ') : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)
            return <div key={key}><dt>{LOG_LABELS[key]}</dt><dd>{text || 'None'}</dd></div>
          })}</dl>
        </details>
      ))}
    </section>
    <section className="card">
      <h3>Lab results</h3>
      <table><thead><tr><th>Date</th><th>Marker</th><th>Value</th></tr></thead><tbody>{data.labs.map((lab) => <tr key={lab.id}><td>{lab.date}</td><td>{lab.marker}</td><td>{lab.value}</td></tr>)}</tbody></table>
      <h3>Calendar events</h3>
      <ul>{data.events.map((event) => <li key={event.id}>{event.date}: {event.title} ({event.kind}{event.done ? ', completed' : ''})</li>)}</ul>
      <h3>Checklist</h3>
      <ul>{data.tasks.map((task) => <li key={task.id}>{task.done ? 'Completed' : 'Open'}: {task.text} ({task.phase})</li>)}</ul>
    </section>
    <section className="card">
      <h3>Documents & bills</h3>
      {error && <p role="alert">{error}</p>}
      {!data.docs.length && <p>No documents entered.</p>}
      {data.docs.map((doc) => (
        <details key={doc.id}>
          <summary>{doc.date}: {doc.name} ({doc.category})</summary>
          <button disabled={busy === doc.id} onClick={() => open(doc, false)}>View {doc.name}</button>{' '}
          <button disabled={busy === doc.id} onClick={() => open(doc, true)}>Download {doc.name}</button>
          <dl>{doc.details?.fields.map((field, index) => <div key={index}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl>
          <ul>{doc.details?.charges?.map((charge, index) => <li key={index}>{charge.label}: {charge.amounts.join(', ')}</li>)}</ul>
          <ul>{doc.details?.labs.map((lab, index) => <li key={index}>{lab.marker}: {lab.value}</li>)}</ul>
          <ul>{doc.details?.lineItems?.map((item, index) => <li key={index}>{data.phoneNames?.[item.line] || item.line}: {item.label} {item.amount}</li>)}</ul>
          {doc.details?.phoneLines?.length && <table><thead><tr><th>Line</th>{doc.details.lineColumns?.map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{doc.details.phoneLines.map((line, index) => <tr key={index}><td>{data.phoneNames?.[line.line] || line.line}</td>{line.values.map((value, i) => <td key={i}>{value}</td>)}</tr>)}</tbody></table>}
        </details>
      ))}
      <h3>Carrier settings</h3>
      <p>Free lines: {data.carrierPlan?.freeLines?.map((line) => data.phoneNames?.[line] || line).join(', ') || 'None'}</p>
      <ul>{Object.entries(data.carrierPlan?.typePrices ?? {}).map(([type, price]) => <li key={type}>{type}: {price}</li>)}</ul>
      <ul>{Object.entries(data.phoneNames ?? {}).map(([line, label]) => <li key={line}>{line}: {label}</li>)}</ul>
    </section>
  </>
}
