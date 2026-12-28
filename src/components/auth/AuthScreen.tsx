import { useState, type FormEvent } from 'react'
import { FavoriteRounded } from '@mui/icons-material'
import { Alert, Avatar, Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import { backend } from '../../backend/client'

export function AuthScreen({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = mode === 'signUp'
        ? await backend.auth.signUp.email({ email, password, name: username.trim() })
        : await backend.auth.signIn.email({ email, password })
      if (res.error) setError(res.error.message || res.error.code || 'Something went wrong.')
      else onDone()
    } catch (err) {
      setError((err as Error).message)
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
              <Typography variant="h5" component="h1">Health Tracker</Typography>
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
                label="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                fullWidth
              />
            )}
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
