import { Fragment, useState } from 'react'
import { Trend } from '../shared/ui'
import {
  DOC_CATEGORIES, MARKERS, markerRange, markersFor, rangeText, supplementsFor, symptomsFor, today, uid,
  type AppData, type CarrierPlanSettings, type DailyLog, type DocDetails, type DocKind, type DocMeta, type Phase,
} from '../../domain/data'
import { flagFor } from '../../domain/insights'
import { money, splitBill, type PersonCharges } from '../../domain/carrier'
import { PHASE_LABEL, flagLabel } from '../shared/labels'
import { isPdf, readDocDetails } from '../shared/pdf'
import { useUiStyle } from '../../useUiStyle'

type Update = (fn: (d: AppData) => AppData) => void
interface P { data: AppData; update: Update }
interface DocumentStorage {
  saveFile: (id: string, file: Blob) => Promise<void>
  loadFile: (id: string) => Promise<Blob | undefined>
  deleteFile: (id: string) => Promise<void>
}


const num = (v: string) => (v === '' ? undefined : Number(v))

export function DailyLogView({ data, update }: P) {
  const [date, setDate] = useState(today())
  const [activityError, setActivityError] = useState('')
  const existing = data.logs.find((l) => l.date === date)
  const blank: DailyLog = { date, symptoms: [], supplements: [] }
  const log = existing ?? blank
  const save = (patch: Partial<DailyLog>) =>
    update((d) => {
      const cur = d.logs.find((l) => l.date === date) ?? blank
      const next = { ...cur, ...patch }
      return { ...d, logs: [...d.logs.filter((l) => l.date !== date), next].sort((a, b) => a.date.localeCompare(b.date)) }
    })
  const toggle = (k: 'symptoms' | 'supplements', v: string) =>
    save({ [k]: log[k].includes(v) ? log[k].filter((x) => x !== v) : [...log[k], v] })
  const field = (label: string, k: keyof DailyLog, step = '0.1') => (
    <label>{label}
      <input type="number" step={step} min={k === 'exerciseMin' || k === 'caloriesBurned' ? 0 : undefined} value={(log[k] as number | undefined) ?? ''} onChange={(e) => {
        const value = num(e.target.value)
        if ((k === 'exerciseMin' || k === 'caloriesBurned') && value !== undefined && (!Number.isFinite(value) || value < 0)) {
          setActivityError('Workout minutes and calories burned must be zero or a positive number.')
          return
        }
        setActivityError('')
        save({ [k]: value })
      }} />
    </label>
  )
  return (
    <section className="card">
      <h2>Daily log</h2>
      <label>Date <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="grid">
        {field('Weight (kg)', 'weightKg')}
        {field('BP systolic', 'sys', '1')}
        {field('BP diastolic', 'dia', '1')}
        {field('Resting HR', 'restingHr', '1')}
        {data.kind === 'female' && field('Basal temp (°C)', 'bbtC', '0.01')}
        {field('Sleep (hrs)', 'sleepHrs')}
        {field('Water (L)', 'waterL')}
        {field('Exercise (min)', 'exerciseMin', '1')}
        {field('Calories burned (kcal)', 'caloriesBurned', '1')}
        <label>Mood (1-5)<input type="range" min={1} max={5} value={log.mood ?? 3} onChange={(e) => save({ mood: +e.target.value })} /> {log.mood ?? '-'}</label>
        <label>Energy (1-5)<input type="range" min={1} max={5} value={log.energy ?? 3} onChange={(e) => save({ energy: +e.target.value })} /> {log.energy ?? '-'}</label>
        {data.kind === 'male' && field('Ejaculations today', 'ejac', '1')}
      </div>
      {activityError && <p role="alert">{activityError}</p>}
      {data.kind === 'female' && <label className="inline"><input type="checkbox" checked={!!log.period} onChange={(e) => save({ period: e.target.checked })} /> Period / bleeding today</label>}
      <h3>Supplements taken</h3>
      <div className="chips">{supplementsFor(data.kind).map((s) => <button key={s} className={log.supplements.includes(s) ? 'on' : ''} onClick={() => toggle('supplements', s)}>{s}</button>)}</div>
      <h3>Symptoms</h3>
      <div className="chips">{symptomsFor(data.kind).map((s) => <button key={s} className={log.symptoms.includes(s) ? 'on' : ''} onClick={() => toggle('symptoms', s)}>{s}</button>)}</div>
      {!!data.medications?.length && <>
        <h3>Medications taken</h3>
        <p className="muted">Follow your prescribed instructions. Checked means taken on this date, not a dose recommendation.</p>
        {data.medications.map((m) => <label key={m.id} className="inline"><input type="checkbox" checked={log.medicationsTaken?.includes(m.id) ?? false} onChange={(e) => save({ medicationsTaken: e.target.checked ? [...(log.medicationsTaken ?? []), m.id] : log.medicationsTaken?.filter((id) => id !== m.id) })} />{m.name} - {m.instructions}</label>)}
      </>}
      <label>Food & meal notes<textarea value={log.foodNotes ?? ''} onChange={(e) => save({ foodNotes: e.target.value })} placeholder="Meals, snacks, and habits to discuss with your clinician" /></label>
      <label>Notes<textarea value={log.notes ?? ''} onChange={(e) => save({ notes: e.target.value })} /></label>
      {existing && <button className="danger" onClick={() => update((d) => ({ ...d, logs: d.logs.filter((l) => l.date !== date) }))}>Delete this day</button>}
    </section>
  )
}
export function Labs({ data, update }: P) {
  const available = markersFor(data.kind)
  const [marker, setMarker] = useState(available[0].name)
  const [date, setDate] = useState(today())
  const [value, setValue] = useState('')
  const [custom, setCustom] = useState('')
  const def = MARKERS.find((m) => m.name === marker)
  const names = [...new Set([...available.map((m) => m.name), ...data.labs.map((l) => l.marker)])]
  const series = data.labs.filter((l) => l.marker === marker).sort((a, b) => a.date.localeCompare(b.date))
  const add = () => {
    const name = custom.trim() || marker
    if (value === '' || isNaN(+value)) return
    update((d) => ({ ...d, labs: [...d.labs, { id: uid(), date, marker: name, value: +value }] }))
    setValue(''); setCustom('')
  }
  return (
    <>
      <section className="card">
        <h2>Add lab result</h2>
        <div className="grid">
          <label>Marker<select value={marker} onChange={(e) => setMarker(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select></label>
          <label>…or custom marker<input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. Zinc" /></label>
          <label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>Value {def && `(${def.unit})`}<input type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        </div>
        <button onClick={add}>Add</button>
        {def && <p className="muted">Reference: {markerRange(def, data.kind).low ?? '–'} to {markerRange(def, data.kind).high ?? '–'} {def.unit}. {def.note} Your lab's own range takes priority.</p>}
      </section>
      <section className="card">
        <h3>{marker} over time</h3>
        <Trend rows={series} keys={['value']} band={def ? [markerRange(def, data.kind).low, markerRange(def, data.kind).high] : undefined} />
      </section>
      <section className="card">
        <h3>All results</h3>
        <table>
          <thead><tr><th>Date</th><th>Marker</th><th>Value</th><th>Reference range</th><th>Status</th><th /></tr></thead>
          <tbody>
            {[...data.labs].sort((a, b) => b.date.localeCompare(a.date)).map((l) => {
              const f = flagFor(l.marker, l.value, data.kind)
              return (
                <tr key={l.id}>
                  <td>{l.date}</td><td>{l.marker}</td><td>{l.value} {MARKERS.find((m) => m.name === l.marker)?.unit}</td>
                  <td className="muted">{rangeText(MARKERS.find((m) => m.name === l.marker), data.kind)} {MARKERS.find((m) => m.name === l.marker)?.unit}</td>
                  <td className={f}>{flagLabel(f)}</td>
                  <td><button className="danger" onClick={() => update((d) => ({ ...d, labs: d.labs.filter((x) => x.id !== l.id) }))}>×</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    </>
  )
}

const DOC_KIND_LABEL: Record<DocKind, string> = {
  lab: 'Lab report', phone: 'Phone bill', electricity: 'Electricity bill', water: 'Water bill', other: 'Document',
}

function ChargesTable({ charges }: { charges: NonNullable<DocDetails['charges']> }) {
  return (
    <table className="charges">
      <thead><tr><th>Description</th><th>Amount</th><th>Breakdown</th></tr></thead>
      <tbody>
        {charges.map((c, i) => (
          <tr key={i}>
            <td>{c.label || '—'}</td>
            <td className="money">{c.amounts[c.amounts.length - 1]}</td>
            <td className="muted">{c.amounts.slice(0, -1).join(' · ')}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function DocDetailsView({ doc, data, update, hideCharges }: P & { doc: DocMeta; hideCharges?: boolean }) {
  const details = doc.details
  if (!details) return null
  const addLabs = () => update((d) => {
    const fresh = details.labs.filter((l) => !d.labs.some((x) => x.date === doc.date && x.marker === l.marker && x.value === l.value))
    return {
      ...d,
      labs: [...d.labs, ...fresh.map((l) => ({ id: uid(), date: doc.date, marker: l.marker, value: l.value }))],
      docs: d.docs.map((x) => (x.id === doc.id && x.details ? { ...x, details: { ...x.details, labsAdded: true } } : x)),
    }
  })
  return (
    <div className="doc-details">
      <b>{DOC_KIND_LABEL[details.kind]}</b>
      {details.noText && <p className="muted">No selectable text found. This may be a scanned PDF.</p>}
      {!details.noText && !details.fields.length && !details.labs.length && !details.preview && <p className="muted">No details recognized.</p>}
      {details.fields.length > 0 && (
        <dl>{details.fields.map((f) => <Fragment key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></Fragment>)}</dl>
      )}
      {details.labs.length > 0 && (
        <>
          <table>
            <thead><tr><th>Marker</th><th>Value</th><th>Status</th></tr></thead>
            <tbody>
              {details.labs.map((l) => {
                const f = flagFor(l.marker, l.value, data.kind)
                return <tr key={l.marker}><td>{l.marker}</td><td>{l.value} {MARKERS.find((m) => m.name === l.marker)?.unit}</td><td className={f}>{flagLabel(f)}</td></tr>
              })}
            </tbody>
          </table>
          <p className="muted">Check the values and units against the report before adding them.</p>
          <button onClick={addLabs} disabled={details.labsAdded}>{details.labsAdded ? 'Added to Labs' : `Add ${details.labs.length} value${details.labs.length === 1 ? '' : 's'} to Labs (${doc.date})`}</button>
        </>
      )}
      {!hideCharges && !!details.charges?.length && (
        <>
          <b>Charges</b>
          <ChargesTable charges={details.charges} />
        </>
      )}
      {details.preview && <p className="muted doc-preview">{details.preview}…</p>}
    </div>
  )
}

interface UploadOptions {
  fixedCategory?: string
  hideCharges?: boolean
  title?: string
  intro?: string
}

export function UploadDocument({ data, update, saveFile, fixedCategory, hideCharges, title = 'Upload document', intro }: P & Pick<DocumentStorage, 'saveFile'> & UploadOptions) {
  const [chosenCategory, setCategory] = useState(DOC_CATEGORIES[0])
  const category = fixedCategory ?? chosenCategory
  const [date, setDate] = useState(today())
  const [files, setFiles] = useState<File[]>([])
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)
  const [recent, setRecent] = useState<string[]>([])

  const addFiles = (incoming: FileList | null) => {
    if (!incoming) return
    setFiles(Array.from(incoming))
    setMessage(null)
  }

  const upload = async () => {
    if (!files.length) return
    setUploading(true)
    setMessage(null)
    setRecent([])
    const failed: File[] = []
    const errors: string[] = []
    let uploaded = 0
    for (const file of files) {
      const id = uid()
      try {
        await saveFile(id, file)
      } catch (error) {
        failed.push(file)
        errors.push(`${file.name}: ${error instanceof Error ? error.message : 'Upload failed.'}`)
        continue
      }
      const details = await readDocDetails(file, file.name, data.kind)
      // Record each file as soon as it's saved, so a later failure can't orphan it
      update((d) => ({ ...d, docs: [...d.docs, { id, name: file.name, date, category, type: file.type, size: file.size, ...(details ? { details } : {}) }] }))
      if (details) setRecent((r) => [...r, id])
      uploaded++
    }
    // Keep failed files selected so they can be retried
    setFiles(failed)
    const done = uploaded ? `${uploaded} document${uploaded === 1 ? '' : 's'} uploaded.` : ''
    setMessage(failed.length
      ? { text: [done, `Couldn't upload ${errors.join('; ')}`].filter(Boolean).join(' '), error: true }
      : { text: done, error: false })
    setUploading(false)
  }

  return (
    <section className="card">
      <h2>{title}</h2>
      <p className="muted">{intro ?? 'Add medical records, lab reports, bills, or other documents. Details are read from PDFs with selectable text.'}</p>
      <div className="grid">
        {!fixedCategory && <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{DOC_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>}
        <label>Document date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <label
        className={`upload-dropzone${files.length ? ' has-files' : ''}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files) }}
      >
        <input type="file" multiple onChange={(e) => addFiles(e.target.files)} />
        <span className="upload-icon" aria-hidden="true">⬆</span>
        <strong>{files.length ? `${files.length} file${files.length === 1 ? '' : 's'} selected` : 'Choose files or drag them here'}</strong>
        <span className="muted">{files.length ? files.map((file) => file.name).join(', ') : 'Up to 8 MB per file'}</span>
      </label>
      {message && <p className={message.error ? 'upload-error' : 'upload-success'}>{message.text}</p>}
      <button onClick={upload} disabled={!files.length || uploading}>{uploading ? 'Uploading…' : 'Upload document'}</button>
      {data.docs.filter((d) => recent.includes(d.id)).map((d) => (
        <div key={d.id} className="doc-result">
          <h3>{d.name}</h3>
          <DocDetailsView doc={d} data={data} update={update} hideCharges={hideCharges} />
        </div>
      ))}
    </section>
  )
}

export function Documents({ data, update, saveFile, loadFile, deleteFile }: P & DocumentStorage) {
  const [category, setCategory] = useState(DOC_CATEGORIES[0])
  const [date, setDate] = useState('2026-09-01')
  const [open, setOpen] = useState<string | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const upload = async (files: FileList | null) => {
    if (!files) return
    for (const f of Array.from(files)) {
      const id = uid()
      await saveFile(id, f)
      const details = await readDocDetails(f, f.name, data.kind)
      update((d) => ({ ...d, docs: [...d.docs, { id, name: f.name, date, category, type: f.type, size: f.size, ...(details ? { details } : {}) }] }))
    }
  }
  // For PDFs uploaded before details were read automatically
  const readDetails = async (doc: DocMeta) => {
    setReading(doc.id)
    const blob = await loadFile(doc.id)
    const details = blob && await readDocDetails(blob, doc.name, data.kind)
    setReading(null)
    if (!details) return alert('Could not read details from this PDF.')
    update((d) => ({ ...d, docs: d.docs.map((x) => (x.id === doc.id ? { ...x, details } : x)) }))
    setOpen(doc.id)
  }
  const openFile = async (id: string, download: boolean, name: string) => {
    const blob = await loadFile(id)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const viewable = /^(application\/pdf|image\/(png|jpe?g|gif|webp))$/.test(blob.type)
    if (download || !viewable) {
      const a = document.createElement('a')
      a.href = url; a.download = name; a.click()
    } else window.open(url, '_blank')
  }
  return (
    <section className="card">
      <h2>Documents</h2>
      <p className="muted">Files are saved to your account (up to 8 MB each) and only you can see them.</p>
      <div className="grid">
        <label>Category<select value={category} onChange={(e) => setCategory(e.target.value)}>{DOC_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Document date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Files<input type="file" multiple onChange={(e) => { upload(e.target.files); e.target.value = '' }} /></label>
      </div>
      <table>
        <thead><tr><th>Date</th><th>Name</th><th>Category</th><th>Size</th><th /></tr></thead>
        <tbody>
          {[...data.docs].sort((a, b) => b.date.localeCompare(a.date)).map((d) => (
            <Fragment key={d.id}>
              <tr>
                <td>{d.date}</td><td>{d.name}</td><td>{d.category}</td><td>{(d.size / 1024).toFixed(0)} KB</td>
                <td>
                  {d.details
                    ? <button className={open === d.id ? 'on' : ''} onClick={() => setOpen(open === d.id ? null : d.id)}>Details</button>
                    : isPdf(d) && <button onClick={() => readDetails(d)} disabled={reading === d.id}>{reading === d.id ? 'Reading…' : 'Read details'}</button>}{' '}
                  <button onClick={() => openFile(d.id, false, d.name)}>View</button>{' '}
                  <button onClick={() => openFile(d.id, true, d.name)}>Download</button>{' '}
                  <button className="danger" onClick={async () => { await deleteFile(d.id); update((x) => ({ ...x, docs: x.docs.filter((y) => y.id !== d.id) })) }}>×</button>
                </td>
              </tr>
              {open === d.id && d.details && (
                <tr><td colSpan={5}><DocDetailsView doc={d} data={data} update={update} /></td></tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  )
}

const PHONE_BILL = 'Phone bill'
const fmtMoney = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toFixed(2)}`
const cellMoney = (n: number) => (n ? fmtMoney(n) : '—')
const monthOf = (date: string) => new Date(`${date}T00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
const SPLIT_COLUMNS: [keyof PersonCharges, string][] = [
  ['plan', 'Plan'], ['device', 'Device payment'], ['services', 'Services & usage'], ['oneTime', 'One-time & credits'], ['taxes', 'Taxes & fees'], ['total', 'Total'],
]

function CarrierPeople({ bills, data, update, reread, reading }: P & { bills: DocMeta[]; reread: (docs: DocMeta[]) => void; reading: boolean }) {
  const [month, setMonth] = useState('all')
  const [person, setPerson] = useState('all')
  const names = data.phoneNames ?? {}
  const plan = data.carrierPlan ?? {}
  const freeLines = new Set(plan.freeLines ?? [])
  const nameOf = (line: string) => names[line] || line
  const summaries = bills.filter((b) => b.details?.billType !== 'detail' && b.details?.phoneLines?.length)
  const details = bills.filter((b) => b.details?.billType === 'detail' && b.details?.lineItems?.length)
  const missing = bills.filter((b) => !b.details?.billType && isPdf(b) && !b.details?.noText)
  const splits = summaries.map((b) => ({ bill: b, split: splitBill(b.details!, plan) })).filter((s) => s.split)
  const numbers = [...new Set([
    ...splits.flatMap((s) => s.split!.people.map((p) => p.line)),
    ...details.flatMap((b) => b.details!.lineItems!.map((l) => l.line)),
  ])].filter((l) => l.startsWith('('))
  const typeOf = (line: string) => splits.flatMap((s) => s.split!.people).find((p) => p.line === line)?.type
  const otherTypes = [...new Set(splits.flatMap((s) => s.split!.people.map((p) => p.type)).filter((t): t is string => !!t && !/voice|phone/i.test(t)))]
  const months = [...new Set([...summaries, ...details].sort((a, b) => b.date.localeCompare(a.date)).map((b) => monthOf(b.date)))]
  const inMonth = (b: DocMeta) => month === 'all' || monthOf(b.date) === month
  const forPerson = (line: string) => person === 'all' || line === person
  const latest = splits[0]?.split!.people

  const summaryRows = splits.filter((s) => inMonth(s.bill)).flatMap((s) => s.split!.people.filter((p) => forPerson(p.line)).map((p) => ({ bill: s.bill, p })))
  const columns = SPLIT_COLUMNS.filter(([k]) => ['plan', 'device', 'taxes', 'total'].includes(k) || summaryRows.some((r) => r.p[k]))
  const sum = (k: keyof PersonCharges) => summaryRows.reduce((a, r) => a + (r.p[k] as number), 0)
  const checks = person === 'all' ? splits.filter((s) => inMonth(s.bill) && s.split!.billTotal) : []
  const detailRows = details.filter(inMonth).flatMap((b) => b.details!.lineItems!.filter((i) => forPerson(i.line)).map((i) => ({ bill: b, i })))
  const detailTotal = detailRows.reduce((a, r) => a + money(r.i.amount), 0)
  const rename = (line: string, name: string) => update((d) => ({ ...d, phoneNames: { ...d.phoneNames, [line]: name } }))
  const setPlan = (patch: CarrierPlanSettings) => update((d) => ({ ...d, carrierPlan: { ...d.carrierPlan, ...patch } }))
  const toggleFree = (line: string) => setPlan({ freeLines: freeLines.has(line) ? [...freeLines].filter((l) => l !== line) : [...freeLines, line] })
  const setTypePrice = (type: string, value: string) => {
    const prices = { ...plan.typePrices }
    if (value === '') delete prices[type]
    else prices[type] = Number(value)
    setPlan({ typePrices: prices })
  }
  const filtered = month !== 'all' || person !== 'all' ? ' for this selection' : ' yet'

  return (
    <>
      <section className="card">
        <h2>People on the account</h2>
        <p className="muted">
          {missing.length > 0 ? `${missing.length} bill${missing.length === 1 ? ' was' : 's were'} uploaded before per-person details were read. ` : 'Read your bills again to pick up reading fixes. '}
          <button onClick={() => reread(bills.filter((b) => isPdf(b)))} disabled={reading}>{reading ? 'Reading…' : 'Read all bills again'}</button>
        </p>
        {!numbers.length ? <p className="muted">No phone lines found in your bills yet.</p> : (
          <>
            {latest && (
              <p>
                <b>{latest.length}</b> line{latest.length === 1 ? '' : 's'} on the latest summary bill ({monthOf(splits[0].bill.date)}):{' '}
                {Object.entries(latest.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.type || 'Other']: (acc[p.type || 'Other'] ?? 0) + 1 }), {}))
                  .map(([t, n]) => `${n} ${t}`).join(', ')}
                {freeLines.size > 0 && `, ${freeLines.size} free`}.
              </p>
            )}
            <p className="muted">The plan is billed once for the account. It's split equally across paying voice lines; free lines pay $0. Taxes and account fees are split by each line's plan share.</p>
            <table>
              <thead><tr><th>Number</th><th>Type</th><th>Name</th><th>Free line</th></tr></thead>
              <tbody>
                {numbers.map((n) => (
                  <tr key={n}>
                    <td>{n}</td>
                    <td>{typeOf(n) ?? ''}</td>
                    <td><input value={names[n] ?? ''} placeholder="Name" onChange={(e) => rename(n, e.target.value)} /></td>
                    <td><input type="checkbox" checked={freeLines.has(n)} onChange={() => toggleFree(n)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {otherTypes.length > 0 && (
              <div className="grid">
                {otherTypes.map((t) => (
                  <label key={t}>{t} plan price per line (before tax)
                    <input type="number" min="0" step="0.01" placeholder="From bill" value={plan.typePrices?.[t] ?? ''} onChange={(e) => setTypePrice(t, e.target.value)} />
                  </label>
                ))}
              </div>
            )}
            <div className="grid">
              <label>Month<select value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="all">All months</option>
                {months.map((m) => <option key={m}>{m}</option>)}
              </select></label>
              <label>Person<select value={person} onChange={(e) => setPerson(e.target.value)}>
                <option value="all">Everyone</option>
                {numbers.map((n) => <option key={n} value={n}>{nameOf(n)}</option>)}
              </select></label>
            </div>
          </>
        )}
      </section>
      {person !== 'all' && (summaryRows.length > 0 || detailRows.length > 0) && (
        <section className="card">
          <h2>{nameOf(person)}</h2>
          <div className="doc-details">
            <dl>
              <dt>Number</dt><dd>{person}{freeLines.has(person) ? ' (free line)' : ''}</dd>
              {typeOf(person) && <><dt>Line type</dt><dd>{typeOf(person)}</dd></>}
              <dt>Months</dt><dd>{month === 'all' ? new Set([...summaryRows, ...detailRows].map((r) => monthOf(r.bill.date))).size : month}</dd>
              {columns.map(([k, label]) => <Fragment key={k}><dt>{label}</dt><dd>{fmtMoney(sum(k))}</dd></Fragment>)}
              {summaryRows.length > 1 && <><dt>Average per month</dt><dd>{fmtMoney(sum('total') / summaryRows.length)}</dd></>}
              {detailRows.length > 0 && <><dt>Itemized charges</dt><dd>{detailRows.length} totaling {fmtMoney(detailTotal)}</dd></>}
            </dl>
          </div>
        </section>
      )}
      <section className="card">
        <h2>Summary</h2>
        <p className="muted">From summary bills: what each person owes per month, with the account plan, taxes and fees split across lines.</p>
        {!summaryRows.length ? <p className="muted">No summary bill data{filtered}.</p> : (
          <>
            <div className="table-scroll"><table className="charges">
              <thead><tr><th>Month</th><th>Person</th><th>Type</th>{columns.map(([k, label]) => <th key={k} className="money">{label}</th>)}</tr></thead>
              <tbody>
                {summaryRows.map(({ bill, p }) => (
                  <tr key={`${bill.id}-${p.line}`}>
                    <td>{monthOf(bill.date)}</td>
                    <td>{nameOf(p.line)}{names[p.line] && <div className="muted">{p.line}</div>}</td>
                    <td>{p.type ?? ''}{p.free && <div className="muted">Free</div>}</td>
                    {columns.map(([k]) => <td key={k} className="money">{k === 'total' ? <b>{fmtMoney(p.total)}</b> : cellMoney(p[k] as number)}</td>)}
                  </tr>
                ))}
              </tbody>
              {summaryRows.length > 1 && (
                <tfoot><tr><th colSpan={3}>Total</th>{columns.map(([k]) => <th key={k} className="money">{fmtMoney(sum(k))}</th>)}</tr></tfoot>
              )}
            </table></div>
            {checks.map(({ bill, split }) => {
              const lines = split!.people.reduce((a, p) => a + p.total, 0)
              const ok = Math.abs(lines - split!.billTotal!) < 0.02
              return (
                <p key={bill.id} className={ok ? 'upload-success' : 'upload-error'}>
                  {monthOf(bill.date)}: lines add up to {fmtMoney(lines)}, bill total is {fmtMoney(split!.billTotal!)}{ok ? '.' : '. Check the free lines and plan prices.'}
                </p>
              )
            })}
          </>
        )}
      </section>
      <section className="card">
        <h2>Detail</h2>
        <p className="muted">From detailed bills: every itemized charge per person.</p>
        {!detailRows.length ? <p className="muted">No detailed bill data{filtered}.</p> : (
          <table className="charges">
            <thead><tr><th>Month</th><th>Person</th><th>Charge</th><th>Amount</th></tr></thead>
            <tbody>
              {detailRows.map(({ bill, i }, n) => (
                <tr key={`${bill.id}-${n}`}>
                  <td>{monthOf(bill.date)}</td>
                  <td>{i.line === 'Account' ? 'Account (shared)' : nameOf(i.line)}</td>
                  <td>{i.label || '—'}</td>
                  <td className="money">{i.amount}</td>
                </tr>
              ))}
            </tbody>
            {detailRows.length > 1 && <tfoot><tr><th colSpan={3}>Total</th><th className="money">{fmtMoney(detailTotal)}</th></tr></tfoot>}
          </table>
        )}
      </section>
    </>
  )
}

export function Carrier({ data, update, saveFile, loadFile }: P & Pick<DocumentStorage, 'saveFile' | 'loadFile'>) {
  const bills = data.docs
    .filter((d) => d.category === PHONE_BILL || d.details?.kind === 'phone')
    .sort((a, b) => b.date.localeCompare(a.date))
  const field = (d: DocMeta, label: string) => d.details?.fields.find((f) => f.label === label)?.value ?? '—'
  const [reading, setReading] = useState(false)
  // For bills uploaded before charges and per-line details were read
  const reread = async (docs: DocMeta[]) => {
    setReading(true)
    let failed = 0
    for (const doc of docs) {
      const blob = await loadFile(doc.id)
      const details = blob && await readDocDetails(blob, doc.name, data.kind)
      if (!details) { failed++; continue }
      update((d) => ({ ...d, docs: d.docs.map((x) => (x.id === doc.id ? { ...x, details: { ...details, labsAdded: x.details?.labsAdded } } : x)) }))
    }
    setReading(false)
    if (failed) alert(`Could not read ${failed} PDF${failed === 1 ? '' : 's'}.`)
  }
  const view = async (id: string) => {
    const blob = await loadFile(id)
    if (blob) window.open(URL.createObjectURL(blob), '_blank')
  }
  return (
    <>
      <UploadDocument
        data={data}
        update={update}
        saveFile={saveFile}
        fixedCategory={PHONE_BILL}
        hideCharges
        title="Upload T-Mobile bill"
        intro='Upload T-Mobile summary or detailed PDF bills. Summary bills fill the Summary table, detailed bills fill the Detail table. Include "summary" or "detail" in the file name to be sure.'
      />
      <section className="card">
        <h2>T-Mobile bills</h2>
        {bills.length ? (
          <table>
            <thead><tr><th>Bill date</th><th>Type</th><th>Billing period</th><th>Amount due</th><th>Due date</th><th /></tr></thead>
            <tbody>
              {bills.map((d) => (
                <tr key={d.id}>
                  <td>{d.date}</td><td>{d.details?.billType === 'detail' ? 'Detail' : d.details?.billType === 'summary' ? 'Summary' : '—'}</td><td>{field(d, 'Billing period')}</td><td>{field(d, 'Amount due')}</td><td>{field(d, 'Due date')}</td>
                  <td><button onClick={() => view(d.id)}>View</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="muted">No bills uploaded yet.</p>}
      </section>
      {bills.length > 0 && <CarrierPeople bills={bills} data={data} update={update} reread={reread} reading={reading} />}
    </>
  )
}

export function Checklist({ data, update }: P) {
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<Phase>(data.profile.phase)
  const tasks = data.tasks.filter((t) => t.phase === phase)
  return (
    <section className="card">
      <h2>Checklist</h2>
      <div className="chips">{(Object.keys(PHASE_LABEL) as Phase[]).map((p) => <button key={p} className={p === phase ? 'on' : ''} onClick={() => setPhase(p)}>{PHASE_LABEL[p]}</button>)}</div>
      <ul className="tasks">
        {tasks.map((t) => (
          <li key={t.id}>
            <label className="inline"><input type="checkbox" checked={t.done} onChange={() => update((d) => ({ ...d, tasks: d.tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)) }))} /> <span className={t.done ? 'done' : ''}>{t.text}</span></label>
            {t.custom && <button className="danger" onClick={() => update((d) => ({ ...d, tasks: d.tasks.filter((x) => x.id !== t.id) }))}>×</button>}
          </li>
        ))}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; update((d) => ({ ...d, tasks: [...d.tasks, { id: uid(), phase, text: text.trim(), done: false, custom: true }] })); setText('') }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add your own item" /> <button>Add</button>
      </form>
    </section>
  )
}

const LOOKS = [
  ['modern', 'Dashboard-First Modern', 'Rounded cards, soft shadows and a gradient welcome banner.'],
  ['enterprise', 'Clean Enterprise', 'Flat, compact and bordered, like a business app.'],
] as const

export function Settings({ data, update, replace }: P & { replace: (d: AppData) => void }) {
  const { style, setStyle } = useUiStyle()
  const exportJson = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    a.download = `thrivr-backup-${today()}.json`
    a.click()
  }
  const importJson = async (f?: File) => {
    if (!f) return
    try { replace({ ...JSON.parse(await f.text()), kind: data.kind }) } catch { alert('Invalid backup file') }
  }
  return (
    <>
    <section className="card">
      <h2>Look</h2>
      <p className="muted">Saved in this browser.</p>
      <div className="chips">
        {LOOKS.map(([id, name]) => <button key={id} className={style === id ? 'on' : ''} onClick={() => setStyle(id)}>{name}</button>)}
      </div>
      <p className="muted">{LOOKS.find(([id]) => id === style)?.[2]}</p>
    </section>
    <section className="card">
      <h2>Plans & backup</h2>
      <p className="muted">Click your name at the bottom of the sidebar to edit your personal details.</p>
      <h3>Supplement plan</h3>
      <p className="muted">Dose and how many times per week you take each one. Adherence on the dashboard is measured against this.</p>
      <div className="grid">
        {supplementsFor(data.kind).map((s) => {
          const plan = data.config.supplementPlan?.[s]
          const save = (patch: Partial<{ dose: string; perWeek: number }>) =>
            update((d) => ({ ...d, config: { ...d.config, supplementPlan: { ...d.config.supplementPlan, [s]: { dose: '', perWeek: 7, ...d.config.supplementPlan?.[s], ...patch } } } }))
          return (
            <div key={s} className="plan">
              <b>{s}</b>
              <input placeholder="Dose, e.g. 6,000 IU" value={plan?.dose ?? ''} onChange={(e) => save({ dose: e.target.value })} />
              <label className="inline">per week <input type="number" min={1} max={14} value={plan?.perWeek ?? 7} onChange={(e) => save({ perWeek: Math.max(+e.target.value || 7, 1) })} style={{ width: 60 }} /></label>
            </div>
          )
        })}
      </div>
      <h3>Backup (data only, uploaded documents are not included)</h3>
      <button onClick={exportJson}>Export JSON</button>{' '}
      <label className="inline">Import JSON <input type="file" accept=".json" onChange={(e) => importJson(e.target.files?.[0])} /></label>
    </section>
    </>
  )
}
