import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { partnerApi, type PartnerConnection } from '../../backend/partners'
import { mergeData, type AppData } from '../../domain/data'
import { ReadOnlyPartner } from './ReadOnlyPartner'

export function PartnerView() {
  const [connection, setConnection] = useState<PartnerConnection | null>(null)
  const [data, setData] = useState<AppData | null>(null)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const version = useRef(0)
  const mutating = useRef(false)
  const invalidate = useCallback(() => { version.current++ }, [])
  const load = useCallback(() => {
    if (mutating.current) return Promise.resolve()
    const request = ++version.current
    return partnerApi.connection().then(async (next) => {
      if (request !== version.current) return
      setConnection(next)
      if (next?.status !== 'accepted' || !next.partner_enabled) {
        setData(null)
        setError('')
        return
      }
      const body = await partnerApi.getData(next.partner_id)
      if (request !== version.current) return
      setData(body ? mergeData(body) : null)
      setError('')
    }).catch((e) => {
      if (request !== version.current) return
      setData(null)
      setError(e instanceof Error ? e.message : 'Could not load partner access.')
    }).finally(() => { if (request === version.current) setLoading(false) })
  }, [])
  useEffect(() => {
    void load()
    const timer = setInterval(load, 15000)
    window.addEventListener('focus', load)
    return () => { invalidate(); clearInterval(timer); window.removeEventListener('focus', load) }
  }, [load, invalidate])
  const run = async (action: () => Promise<void>) => {
    mutating.current = true
    setBusy(true)
    setError('')
    invalidate()
    setData(null)
    try {
      await action()
      mutating.current = false
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change partner access.')
    } finally { mutating.current = false; setBusy(false) }
  }
  const invite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    void run(() => partnerApi.invite(email))
  }
  const remove = () => {
    if (connection && window.confirm('Remove this connection? Both accounts immediately lose access to the other person’s app data. Previously downloaded copies cannot be recalled.'))
      void run(() => partnerApi.unlink(connection.id))
  }
  return <>
    <section className="card">
      <h2>Partner</h2>
      <p>Connect two individual accounts by invitation. Acceptance gives both people read-only access to all app data, including profile contact details, health logs, medications, goals, documents and bills.</p>
      <p className="muted">Neither partner can edit or delete the other's data. Either person can unlink. Downloaded copies cannot be recalled. New reads are blocked immediately after unlinking; this screen refreshes every 15 seconds.</p>
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading partner access...</p> : connection ? <>
        <p>{connection.status === 'accepted' ? 'Linked with' : connection.is_sender ? 'Invitation sent to' : 'Invitation from'} <b>{connection.partner_name}</b> ({connection.partner_email}).</p>
        {!connection.partner_enabled && <p>That account is disabled. Its shared data is unavailable.</p>}
        {connection.status === 'pending' && !connection.is_sender && <button disabled={busy || !connection.partner_enabled} onClick={() => {
          if (window.confirm('Accept and share all app data, including health records, profile contact details, documents and bills, with this account?'))
            void run(() => partnerApi.accept(connection.id))
        }}>Accept and share all app data</button>}{' '}
        <button disabled={busy} onClick={remove}>{connection.status === 'accepted' ? 'Unlink and stop sharing' : connection.is_sender ? 'Cancel invitation' : 'Decline invitation'}</button>
        {connection.status === 'accepted' && connection.partner_enabled && !data && !busy && !error && <p>Your partner has not entered app data, or sharing has ended. Refresh to check access.</p>}
      </> : error ? <p>Refresh to check your connection before sending an invitation.</p> : <form onSubmit={invite}>
        <label>Partner's account email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="inline"><input type="checkbox" required /> I agree to share all my app data read-only if this person accepts.</label>
        <button type="submit" disabled={busy}>Send invitation</button>
      </form>}
      <button disabled={busy} onClick={() => { setLoading(true); void load() }}>Refresh</button>
    </section>
    {connection?.status === 'accepted' && connection.partner_enabled && data && <ReadOnlyPartner key={connection.partner_id} data={data} name={connection.partner_name} email={connection.partner_email} loadFile={(id) => partnerApi.getFile(connection.partner_id, id)} />}
  </>
}
