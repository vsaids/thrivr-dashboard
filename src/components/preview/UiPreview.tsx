import { useState } from 'react'
import {
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  BedtimeRounded,
  DirectionsWalkRounded,
  FilterListRounded,
  PaymentsRounded,
  SearchRounded,
  TaskAltRounded,
} from '@mui/icons-material'
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  Button,
  Chip,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type Style = 'enterprise' | 'modern'

// Mock data only; nothing here is read from or saved to the account
const KPIS = [
  { label: 'Monthly spend', value: '$1,284', delta: -4.2, icon: PaymentsRounded },
  { label: 'Average sleep', value: '7.2 h', delta: 3.1, icon: BedtimeRounded },
  { label: 'Daily steps', value: '8,940', delta: 6.8, icon: DirectionsWalkRounded },
  { label: 'Open tasks', value: '5', delta: -12.5, icon: TaskAltRounded },
]
const SPEND = [
  { month: 'Jul', spend: 1410, budget: 1350 },
  { month: 'Aug', spend: 1325, budget: 1350 },
  { month: 'Sep', spend: 1388, budget: 1350 },
  { month: 'Oct', spend: 1297, budget: 1350 },
  { month: 'Nov', spend: 1340, budget: 1350 },
  { month: 'Dec', spend: 1284, budget: 1350 },
]
const ROWS = [
  { date: 'Dec 28', item: 'Phone bill', category: 'Phone', person: 'Alex', amount: 214.6, status: 'Paid' },
  { date: 'Dec 26', item: 'Lipid panel', category: 'Labs', person: 'Sam', amount: 45.0, status: 'Pending' },
  { date: 'Dec 22', item: 'Electricity', category: 'Utilities', person: 'Household', amount: 132.17, status: 'Paid' },
  { date: 'Dec 18', item: 'Gym membership', category: 'Lifestyle', person: 'Jordan', amount: 39.99, status: 'Due' },
  { date: 'Dec 15', item: 'Water', category: 'Utilities', person: 'Household', amount: 58.2, status: 'Paid' },
  { date: 'Dec 10', item: 'Vitamin D refill', category: 'Health', person: 'Alex', amount: 18.5, status: 'Pending' },
] as const
const GOALS = [
  { label: 'Budget used', value: 76 },
  { label: 'Sleep goal', value: 90 },
  { label: 'Step goal', value: 64 },
]
const ACTIVITY = [
  { who: 'Alex', what: 'uploaded the December phone bill', when: '2h ago' },
  { who: 'Sam', what: 'logged blood pressure 118/76', when: '5h ago' },
  { who: 'Jordan', what: 'completed "Book dentist"', when: 'Yesterday' },
  { who: 'Household', what: 'electricity bill paid', when: '2 days ago' },
]
const STATUS_COLOR = { Paid: 'success', Pending: 'warning', Due: 'error' } as const
const usd = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function Delta({ value }: { value: number }) {
  const Icon = value >= 0 ? ArrowUpwardRounded : ArrowDownwardRounded
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, color: value >= 0 ? 'success.main' : 'error.main', fontSize: 13, fontWeight: 600 }}>
      <Icon sx={{ fontSize: 15 }} />{Math.abs(value)}%
    </Box>
  )
}

// Dense and structured: square corners, thin dividers, a filterable data table
function Enterprise() {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Breadcrumbs sx={{ fontSize: 13 }}><span>Thrivr</span><span>Budget</span><Typography color="text.primary" sx={{ fontSize: 13 }}>Expenses</Typography></Breadcrumbs>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', mt: 1, gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h5" component="h2">Expenses</Typography>
            <Typography variant="body2" color="text.secondary">Household spending for December 2026</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" color="inherit" sx={{ borderColor: 'divider', borderRadius: 1 }}>Export</Button>
            <Button variant="contained" sx={{ borderRadius: 1 }}>Add expense</Button>
          </Box>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' }, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper' }}>
        {KPIS.map((k, i) => (
          <Box key={k.label} sx={{ p: 2, borderLeft: { md: i ? 1 : 0 }, borderColor: { md: 'divider' } }}>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>{k.label}</Typography>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
              <Typography sx={{ fontSize: 22, fontWeight: 650 }}>{k.value}</Typography>
              <Delta value={k.delta} />
            </Box>
          </Box>
        ))}
      </Box>
      <Paper variant="outlined" sx={{ borderRadius: 1 }}>
        <Box sx={{ display: 'flex', gap: 1, p: 1.5, borderBottom: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
          <TextField size="small" placeholder="Search expenses" slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> } }} sx={{ minWidth: 220, flex: 1 }} />
          <TextField size="small" select defaultValue="all" sx={{ minWidth: 160 }}>
            <MenuItem value="all">All categories</MenuItem>
            <MenuItem value="utilities">Utilities</MenuItem>
            <MenuItem value="health">Health</MenuItem>
          </TextField>
          <Button startIcon={<FilterListRounded />} color="inherit">More filters</Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: 'grey.50' }}>
              <TableRow>{['Date', 'Item', 'Category', 'Person', 'Status', 'Amount'].map((h) => <TableCell key={h} align={h === 'Amount' ? 'right' : 'left'} sx={{ fontWeight: 600, color: 'text.secondary' }}>{h}</TableCell>)}</TableRow>
            </TableHead>
            <TableBody>
              {ROWS.map((r) => (
                <TableRow key={r.item} hover>
                  <TableCell>{r.date}</TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>{r.item}</TableCell>
                  <TableCell>{r.category}</TableCell>
                  <TableCell>{r.person}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={STATUS_COLOR[r.status]} label={r.status} sx={{ borderRadius: 1 }} /></TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{usd(r.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary">Showing 1–6 of 24</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined" color="inherit" disabled sx={{ borderRadius: 1 }}>Previous</Button>
            <Button size="small" variant="outlined" color="inherit" sx={{ borderColor: 'divider', borderRadius: 1 }}>Next</Button>
          </Box>
        </Box>
      </Paper>
    </Box>
  )
}

// Visual and airy: a gradient hero, big KPI cards, charts first
function Modern() {
  const card = { p: 2.5, borderRadius: 4, boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)', bgcolor: 'background.paper' }
  return (
    <Box sx={{ display: 'grid', gap: 2.5 }}>
      <Box sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, color: '#fff', background: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 55%, #38bdf8 100%)' }}>
        <Typography variant="overline" sx={{ opacity: 0.8 }}>December overview</Typography>
        <Typography variant="h4" component="h2" sx={{ mt: 0.5 }}>You're $66 under budget</Typography>
        <Typography sx={{ opacity: 0.85, mt: 0.5 }}>Sleep is up 3% and steps up 7% compared with last month.</Typography>
        <Box sx={{ display: 'flex', gap: 1, mt: 2.5 }}>
          <Button variant="contained" sx={{ bgcolor: '#fff', color: 'primary.dark', borderRadius: 999, '&:hover': { bgcolor: '#eff6ff' } }}>View report</Button>
          <Button sx={{ color: '#fff', borderRadius: 999, border: '1px solid rgba(255,255,255,0.5)' }}>Add expense</Button>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        {KPIS.map(({ label, value, delta, icon: Icon }) => (
          <Box key={label} sx={card}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.main', borderRadius: 2.5 }}><Icon /></Avatar>
              <Delta value={delta} />
            </Box>
            <Typography sx={{ fontSize: 28, fontWeight: 750, mt: 2, letterSpacing: '-0.03em' }}>{value}</Typography>
            <Typography variant="body2" color="text.secondary">{label}</Typography>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' } }}>
        <Box sx={card}>
          <Typography variant="h6">Spending trend</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Last 6 months against a $1,350 budget</Typography>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={SPEND}>
              <defs>
                <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563eb" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#eef2f7" />
              <XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={12} />
              <YAxis axisLine={false} tickLine={false} fontSize={12} domain={[1200, 1450]} />
              <Tooltip />
              <Area type="monotone" dataKey="budget" stroke="#94a3b8" strokeDasharray="4 4" fill="none" />
              <Area type="monotone" dataKey="spend" stroke="#2563eb" strokeWidth={2.5} fill="url(#spendFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
        <Box sx={{ ...card, display: 'grid', gap: 2, alignContent: 'start' }}>
          <Typography variant="h6">Goals</Typography>
          {GOALS.map((g) => (
            <Box key={g.label}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                <Typography variant="body2">{g.label}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 650 }}>{g.value}%</Typography>
              </Box>
              <LinearProgress variant="determinate" value={g.value} sx={{ height: 8, borderRadius: 4, bgcolor: '#eef2f7' }} />
            </Box>
          ))}
          <ResponsiveContainer width="100%" height={110}>
            <BarChart data={SPEND}>
              <XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={11} />
              <Bar dataKey="spend" fill="#93c5fd" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Box>
      </Box>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
        <Box sx={card}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Recent activity</Typography>
          {ACTIVITY.map((a) => (
            <Box key={a.what} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', py: 1.25 }}>
              <Avatar sx={{ width: 34, height: 34, fontSize: 14, bgcolor: 'primary.main' }}>{a.who[0]}</Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2"><b>{a.who}</b> {a.what}</Typography>
                <Typography variant="caption" color="text.secondary">{a.when}</Typography>
              </Box>
            </Box>
          ))}
        </Box>
        <Box sx={card}>
          <Typography variant="h6" sx={{ mb: 1.5 }}>Upcoming payments</Typography>
          {ROWS.filter((r) => r.status !== 'Paid').map((r) => (
            <Box key={r.item} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.25 }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.item}</Typography>
                <Typography variant="caption" color="text.secondary">{r.person} · {r.category}</Typography>
              </Box>
              <Chip size="small" color={STATUS_COLOR[r.status]} label={r.status} />
              <Typography sx={{ fontWeight: 650, minWidth: 72, textAlign: 'right' }}>{usd(r.amount)}</Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}

export function UiPreview() {
  const [style, setStyle] = useState<Style>('enterprise')
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 2.5 }}>
        <ToggleButtonGroup exclusive size="small" color="primary" value={style} onChange={(_, v: Style | null) => v && setStyle(v)} aria-label="Sample style">
          <ToggleButton value="enterprise">Clean Enterprise</ToggleButton>
          <ToggleButton value="modern">Dashboard-First Modern</ToggleButton>
        </ToggleButtonGroup>
        <Alert severity="info" sx={{ py: 0 }}>Mock data only: a visual demo for reviewing the look and feel.</Alert>
      </Box>
      {style === 'enterprise' ? <Enterprise /> : <Modern />}
    </Box>
  )
}
