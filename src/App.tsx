import { useCallback, useEffect, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Paper, Typography } from '@mui/material'
import { api } from './backend/api'
import { backend, isBackendConfigured } from './backend/client'
import { loadCurrentUser, updateAccountName, type CurrentUser } from './backend/session'
import { DATA_ID, useAppData } from './backend/store'
import { AdminUsers } from './components/admin/AdminUsers'
import { AuthScreen } from './components/auth/AuthScreen'
import { Carrier, Checklist, DailyLogView, Documents, Labs, UploadDocument } from './components/views'
import { Dashboard } from './components/dashboard/Dashboard'
import { CalendarView } from './components/calendar/CalendarView'
import { TrackerLayout, type ContentTab } from './components/layout/TrackerLayout'
import { ProfileView } from './components/views/ProfileView'
import { Preparation } from './components/views/Preparation'
import { Goals2027 } from './components/views/Goals2027'
import { PartnerView } from './components/partners/PartnerView'
import { defaultData, type AppData } from './domain/data'
import { applyAccountDetails, type AccountDetails } from './domain/accounts'

function Tracker({ tab, data, error, update, user, onAccountUpdated, onSignOut }: {
  tab: Exclude<ContentTab, 'Admin'>
  data: AppData
  error: string
  update: (fn: (d: AppData) => AppData) => void
  user: CurrentUser
  onAccountUpdated: () => Promise<void>
  onSignOut: () => void
}) {
  const p = { data, update }
  return (
    <>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {tab === 'Dashboard' && <Dashboard {...p} />}
      {tab === 'Calendar' && <CalendarView {...p} />}
      {tab === 'Daily log' && <DailyLogView {...p} />}
      {tab === 'Profile' && <ProfileView {...p} account={user} onAccountUpdated={onAccountUpdated} onSaveAccount={(name) => updateAccountName(name, user)} onSignOut={onSignOut} />}
      {tab === 'Preparation' && <Preparation {...p} />}
      {tab === '2027 Goals' && <Goals2027 {...p} />}
      {tab === 'Partner' && <PartnerView />}
      {tab === 'Labs' && <Labs {...p} />}
      {tab === 'Upload' && <UploadDocument {...p} saveFile={api.putFile} />}
      {tab === 'Documents' && <Documents {...p} saveFile={api.putFile} loadFile={api.getFile} deleteFile={api.deleteFile} />}
      {tab === 'Carrier' && <Carrier {...p} saveFile={api.putFile} loadFile={api.getFile} />}
      {tab === 'Checklist' && <Checklist {...p} />}
    </>
  )
}

function Main({ user, onSignOut, onAccountUpdated }: { user: CurrentUser; onSignOut: () => void; onAccountUpdated: () => Promise<void> }) {
  if (!user.enabled) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
        <Paper variant="outlined" sx={{ maxWidth: 420, p: 4, borderRadius: 4 }}>
          <Typography variant="h5" component="h2" gutterBottom>Account disabled</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>An administrator has disabled this account.</Typography>
          <Button variant="contained" onClick={onSignOut}>Sign out</Button>
        </Paper>
      </Box>
    )
  }
  return <Workspace user={user} onSignOut={onSignOut} onAccountUpdated={onAccountUpdated} />
}

function Workspace({ user, onSignOut, onAccountUpdated }: { user: CurrentUser; onSignOut: () => void; onAccountUpdated: () => Promise<void> }) {
  const { data, error, update } = useAppData()
  if (!data) return error
    ? <Alert severity="error">{error}</Alert>
    : <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}><CircularProgress aria-label="Loading health data" /></Box>
  return (
    <TrackerLayout
      initialTab={data.profile.completed ? 'Home' : 'Profile'}
      storageDescription="Private · stored in your AWS account"
      username={data.profile.displayName || user.username}
      isAdmin={user.isAdmin}
    >
      {(tab) => (tab === 'Admin' ? (user.isAdmin ? <AdminUsers currentUserId={user.id} /> : null) : <Tracker tab={tab} data={data} error={error} update={update} user={user} onAccountUpdated={onAccountUpdated} onSignOut={onSignOut} />)}
    </TrackerLayout>
  )
}

type State = { status: 'loading' } | { status: 'out' } | { status: 'in'; user: CurrentUser } | { status: 'error'; message: string }

function AuthGate() {
  const [state, setState] = useState<State>({ status: 'loading' })

  const refresh = useCallback(async (details?: AccountDetails) => {
    const user = await loadCurrentUser()
    if (details) {
      if (!user) throw new Error('Sign in to finish profile setup.')
      if (user.email.toLowerCase() !== details.email.trim().toLowerCase()) throw new Error('Sign in to the account you just created to finish profile setup.')
      const existing = await api.getData<AppData>(DATA_ID)
      await api.putData(DATA_ID, JSON.stringify(applyAccountDetails(existing ?? defaultData(), details)))
    }
    setState(user ? { status: 'in', user } : { status: 'out' })
  }, [])
  useEffect(() => {
    let alive = true
    loadCurrentUser()
      .then((user) => { if (alive) setState(user ? { status: 'in', user } : { status: 'out' }) })
      .catch((e: Error) => { if (alive) setState({ status: 'error', message: e.message }) })
    return () => { alive = false }
  }, [])

  const signOut = async () => {
    await backend.auth.signOut()
    setState({ status: 'out' })
  }

  if (state.status === 'loading') return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress aria-label="Loading account" /></Box>
  if (state.status === 'error') return <Alert severity="error" sx={{ m: 3 }}>{state.message}</Alert>
  if (state.status === 'out') return <AuthScreen onDone={refresh} />
  return <Main key={state.user.id} user={state.user} onSignOut={signOut} onAccountUpdated={() => refresh()} />
}

export default function App() {
  if (!isBackendConfigured) {
    return <Alert severity="warning" sx={{ m: 3 }}>The backend is not configured. Deploy through Amplify, or run `aws amplifygen3 local run` locally.</Alert>
  }
  return <AuthGate />
}
