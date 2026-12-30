import { useState, type FormEvent } from 'react'
import { today, type AppData, type Kind } from '../../domain/data'
import { latestWeight } from '../../domain/preparation'
import { validatePregnancyDates } from '../../domain/pregnancy'
import { applyAccountDetails, validateAccountDetails, type AccountDetails } from '../../domain/accounts'
import type { CurrentUser } from '../../backend/session'

export function ProfileView({ data, update, account, onAccountUpdated, onSaveAccount, onSignOut }: {
  data: AppData; update: (fn: (d: AppData) => AppData) => void
  account?: CurrentUser; onAccountUpdated?: () => Promise<void>
  onSaveAccount?: (name: string) => Promise<void>
  onSignOut?: () => void
}) {
  const [name, setName] = useState(data.profile.displayName ?? account?.username ?? '')
  const email = account?.email ?? data.profile.email ?? ''
  const [dob, setDob] = useState(data.profile.dob ?? '')
  const [phone, setPhone] = useState(data.profile.phone ?? '')
  const [kind, setKind] = useState<Kind | ''>(data.profile.completed ? data.kind : '')
  const [height, setHeight] = useState(String(data.profile.heightCm ?? ''))
  const [weight, setWeight] = useState(String(latestWeight(data)?.weightKg ?? ''))
  const [cycleLength, setCycleLength] = useState(String(data.profile.cycleLengthDays ?? ''))
  const [startTryingDate, setStartTryingDate] = useState(data.profile.startTryingDate ?? data.goals2027?.tryingDate ?? '')
  const [plannedConceptionDate, setPlannedConceptionDate] = useState(data.profile.plannedConceptionDate ?? '')
  const [lastMenstrualPeriodDate, setLastMenstrualPeriodDate] = useState(data.profile.lastMenstrualPeriodDate ?? '')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const optional = (v: string) => v === '' ? undefined : Number(v)
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const details: AccountDetails = { name, email, dob, sex: kind, heightCm: optional(height), weightKg: optional(weight), phone }
    const detailsError = validateAccountDetails(details)
    if (detailsError) { setError(detailsError); return }
    const dateError = validatePregnancyDates({ startTryingDate, plannedConceptionDate, lastMenstrualPeriodDate: kind === 'female' ? lastMenstrualPeriodDate : undefined })
    if (dateError) { setError(dateError); return }
    setBusy(true)
    setSubmitted(false)
    try {
      if (account) {
        if (!onSaveAccount) throw new Error('Account editing is unavailable.')
        await onSaveAccount(name.trim())
        await onAccountUpdated?.()
      }
      update((d) => {
        const next = applyAccountDetails(d, details)
        return {
          ...next,
          profile: {
            ...next.profile, cycleLengthDays: optional(cycleLength), startTryingDate, plannedConceptionDate,
            ...(kind === 'female' ? { lastMenstrualPeriodDate } : {}),
          },
        }
      })
      setError('')
      setSubmitted(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update your profile.')
    } finally { setBusy(false) }
  }
  return (
    <>
    <section className="card">
      <h2>Edit profile</h2>
      {!data.profile.completed && <p role="status">Welcome! Your account is ready. Set up your own health details here before starting your tracking.</p>}
      <p className="muted">Your partner uses their own account. Manage invitations under Health / Partner. An accepted connection lets both of you read each other's app data, including profile details, documents and bills. Either person can unlink.</p>
      <form onSubmit={save} onChange={() => setSubmitted(false)}>
        <div className="grid">
          <label>Name<input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} /></label>
          <label>Email (cannot be changed)<input type="email" value={email} readOnly aria-readonly="true" /></label>
          <label>Sex for health tracking<select required value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="" disabled>Choose sex</option><option value="female">Female</option><option value="male">Male</option></select></label>
          <label>Date of birth<input required type="date" autoComplete="bday" max={today()} value={dob} onChange={(e) => setDob(e.target.value)} /></label>
          <label>Phone<input type="tel" autoComplete="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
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
        <button type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save profile'}</button>
        {submitted && <p role="status">Profile updated. Changes sync to your account; any save failure appears above.</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
    {onSignOut && (
      <section className="card">
        <h3>Account</h3>
        <p className="muted">Signed in as {email}.</p>
        <button type="button" onClick={onSignOut}>Sign out</button>
      </section>
    )}
    </>
  )
}
