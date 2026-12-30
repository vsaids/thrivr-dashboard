import { useState, type FormEvent } from 'react'
import { FavoriteRounded } from '@mui/icons-material'
import { Alert, Avatar, Box, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { backend } from '../../backend/client'
import { validateAccountDetails, type AccountDetails } from '../../domain/accounts'
import { today } from '../../domain/data'

export function AuthScreen({ onDone }: { onDone: (details?: AccountDetails) => Promise<void> }) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [dob, setDob] = useState('')
  const [sex, setSex] = useState<AccountDetails['sex']>('')
  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')
  const [phone, setPhone] = useState('')
  const [pendingDetails, setPendingDetails] = useState<AccountDetails>()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    let accountCreated = false
    try {
      const details: AccountDetails = {
        name: username.trim(), email: email.trim(), dob, sex,
        heightCm: height === '' ? undefined : Number(height),
        weightKg: weight === '' ? undefined : Number(weight), phone,
      }
      if (mode === 'signUp') {
        const message = validateAccountDetails(details)
        if (message) { setError(message); return }
      }
      const res = mode === 'signUp'
        ? await backend.auth.signUp.email({ email, password, name: username.trim() })
        : await backend.auth.signIn.email({ email, password })
      if (res.error) setError(res.error.message || res.error.code || 'Something went wrong.')
      else {
        if (mode === 'signUp') {
          accountCreated = true
          setPendingDetails(details)
        }
        await onDone(mode === 'signUp' ? details : pendingDetails)
        setPendingDetails(undefined)
      }
    } catch (err) {
      setError(`${accountCreated ? 'Account created. Sign in to finish saving your profile. ' : ''}${err instanceof Error ? err.message : 'Could not complete sign-in.'}`)
      if (accountCreated) setMode('signIn')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, bgcolor: 'background.default' }}>
      <Card sx={{ width: '100%', maxWidth: 440, borderRadius: 4 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 }, '&:last-child': { pb: { xs: 3, sm: 4 } } }}>
          <Stack component="form" onSubmit={submit} spacing={2.25}>
            <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main' }}><FavoriteRounded /></Avatar>
            <Box>
              <Typography variant="h5" component="h1">Thrivr</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {mode === 'signIn' ? 'Sign in to your personal health space.' : 'Create an account to get started.'}
              </Typography>
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              fullWidth
            />
            {mode === 'signUp' && (
              <TextField
                label="Name"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="name"
                fullWidth
              />
            )}
            {mode === 'signUp' && <>
              <TextField label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} required slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today() } }} fullWidth />
              <TextField label="Sex for health tracking" select value={sex} onChange={(e) => setSex(e.target.value as AccountDetails['sex'])} required fullWidth>
                <MenuItem value="female">Female</MenuItem><MenuItem value="male">Male</MenuItem>
              </TextField>
              <TextField label="Height (cm, optional)" type="number" value={height} onChange={(e) => setHeight(e.target.value)} slotProps={{ htmlInput: { min: 1, step: 0.1 } }} fullWidth />
              <TextField label="Weight (kg, optional)" type="number" value={weight} onChange={(e) => setWeight(e.target.value)} slotProps={{ htmlInput: { min: 0.1, step: 0.1 } }} fullWidth />
              <TextField label="Phone (optional)" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} slotProps={{ htmlInput: { maxLength: 40 } }} fullWidth />
              <Typography variant="caption" color="text.secondary">Your personal details stay private unless you accept a partner connection. Linking shares all app data with that partner, read-only.</Typography>
            </>}
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              slotProps={{ htmlInput: { minLength: 8 } }}
              autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
              fullWidth
            />
            <Button type="submit" variant="contained" disabled={busy} size="large">
              {busy ? 'Please wait…' : mode === 'signIn' ? 'Sign in' : 'Create account'}
            </Button>
            <Button
              type="button"
              variant="text"
              onClick={() => { setMode(mode === 'signIn' ? 'signUp' : 'signIn'); setError('') }}
            >
              {mode === 'signIn' ? 'Create an account' : 'I already have an account'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
