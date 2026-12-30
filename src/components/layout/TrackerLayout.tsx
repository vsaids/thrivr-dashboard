import { useState, type ReactNode } from 'react'
import {
  AdminPanelSettingsRounded,
  CalendarMonthRounded,
  ChecklistRounded,
  DashboardRounded,
  DescriptionRounded,
  EditNoteRounded,
  FavoriteRounded,
  HomeRounded,
  LogoutRounded,
  MenuRounded,
  PaletteRounded,
  PhoneIphoneRounded,
  ScienceRounded,
  SettingsRounded,
  UploadFileRounded,
} from '@mui/icons-material'
import {
  AppBar,
  Avatar,
  Box,
  Card,
  CardActionArea,
  CardContent,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material'

const TABS = [
  ['Home', HomeRounded],
  ['Dashboard', DashboardRounded],
  ['Calendar', CalendarMonthRounded],
  ['Daily log', EditNoteRounded],
  ['Labs', ScienceRounded],
  ['Upload', UploadFileRounded],
  ['Documents', DescriptionRounded],
  ['Carrier', PhoneIphoneRounded],
  ['Checklist', ChecklistRounded],
  ['Settings', SettingsRounded],
  ['UI preview', PaletteRounded],
] as const
const ADMIN_TAB = ['Admin', AdminPanelSettingsRounded] as const
const DRAWER_WIDTH = 264

const DESCRIPTIONS: Record<Exclude<Tab, 'Home'>, string> = {
  Dashboard: 'Your health at a glance: trends and insights.',
  Calendar: 'See your daily logs month by month.',
  'Daily log': 'Record symptoms, supplements and daily measurements.',
  Labs: 'Track lab results over time.',
  Upload: 'Add a document such as a lab report or bill.',
  Documents: 'Browse, open and manage everything you uploaded.',
  Carrier: 'Phone bills split per person, month by month.',
  Checklist: 'Tasks and to-dos to stay on track.',
  Settings: 'Profile details and data backup.',
  'UI preview': 'Compare two sample styles with mock data.',
  Admin: 'Manage user accounts.',
}

export type Tab = (typeof TABS)[number][0] | (typeof ADMIN_TAB)[0]

function Home({ username, tabs, open }: { username: string; tabs: readonly (readonly [Tab, typeof HomeRounded])[]; open: (tab: Tab) => void }) {
  const [hour] = useState(() => new Date().getHours())
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return (
    <Box>
      <Typography variant="h4" component="h1" sx={{ fontWeight: 750 }}>{greeting}, {username}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>Health, lifestyle and budget in one place. Where would you like to go?</Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
        {tabs.filter(([name]) => name !== 'Home').map(([name, Icon]) => (
          <Card key={name} variant="outlined" sx={{ borderRadius: 3 }}>
            <CardActionArea onClick={() => open(name)} sx={{ height: '100%' }}>
              <CardContent sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
                <Avatar sx={{ bgcolor: 'primary.light', color: 'primary.dark' }}><Icon /></Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{name}</Typography>
                  <Typography variant="body2" color="text.secondary">{DESCRIPTIONS[name as Exclude<Tab, 'Home'>]}</Typography>
                </Box>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}
      </Box>
    </Box>
  )
}

interface TrackerLayoutProps {
  storageDescription: string
  username: string
  email: string
  isAdmin: boolean
  onSignOut: () => void
  children: (tab: Exclude<Tab, 'Home'>) => ReactNode
}

export function TrackerLayout({ storageDescription, username, email, isAdmin, onSignOut, children }: TrackerLayoutProps) {
  const [tab, setTab] = useState<Tab>('Home')
  const [mobileOpen, setMobileOpen] = useState(false)
  const tabs = isAdmin ? [...TABS, ADMIN_TAB] : TABS

  const navigation = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', px: 2, py: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1, pb: 3.5 }}>
        <Avatar sx={{ width: 38, height: 38, bgcolor: 'primary.main' }}>
          <FavoriteRounded fontSize="small" />
        </Avatar>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 750, lineHeight: 1.2 }}>Thrivr</Typography>
          <Typography variant="caption" color="text.secondary">Health, lifestyle and budget in one place</Typography>
        </Box>
      </Box>
      <Typography variant="overline" color="text.secondary" sx={{ px: 1.5, letterSpacing: '0.1em' }}>
        Workspace
      </Typography>
      <List component="div" disablePadding sx={{ display: 'grid', gap: 0.5, mt: 1 }}>
        {tabs.map(([name, Icon]) => (
          <ListItemButton
            key={name}
            selected={name === tab}
            onClick={() => { setTab(name); setMobileOpen(false) }}
            sx={{
              borderRadius: 2.5,
              minHeight: 44,
              px: 1.5,
              '&.Mui-selected': { color: 'primary.dark', bgcolor: 'primary.light' },
              '&.Mui-selected:hover': { bgcolor: 'primary.light' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 38, color: 'inherit' }}><Icon fontSize="small" /></ListItemIcon>
            <ListItemText primary={name} slotProps={{ primary: { variant: 'body2', sx: { fontWeight: name === tab ? 650 : 500 } } }} />
          </ListItemButton>
        ))}
      </List>
      <Box sx={{ flex: 1 }} />
      <Divider sx={{ mb: 2 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 1, pb: 1 }}>
        <Avatar sx={{ width: 38, height: 38, bgcolor: 'secondary.main', fontSize: 14 }}>
          {username.slice(0, 1).toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 650 }} noWrap>{username}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {isAdmin ? 'Administrator' : 'Personal account'}
          </Typography>
        </Box>
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ px: 1, pt: 0.5, lineHeight: 1.5 }}>
        {storageDescription}
      </Typography>
    </Box>
  )

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{ zIndex: (t) => t.zIndex.drawer + 1, borderBottom: 1, borderColor: 'divider', bgcolor: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(12px)' }}
      >
        <Toolbar sx={{ minHeight: '68px !important', px: { xs: 2, md: 3 } }}>
          <IconButton edge="start" onClick={() => setMobileOpen(true)} aria-label="Open navigation" sx={{ display: { md: 'none' }, mr: 1 }}>
            <MenuRounded />
          </IconButton>
          <Box sx={{ flex: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{tab}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
              {email}
            </Typography>
          </Box>
          <Tooltip title="Sign out">
            <IconButton onClick={onSignOut} aria-label="Sign out" color="default">
              <LogoutRounded />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box', borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper' },
        }}
      >
        <Toolbar sx={{ minHeight: '68px !important' }} />
        {navigation}
      </Drawer>
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
      >
        <Toolbar sx={{ minHeight: '68px !important' }} />
        {navigation}
      </Drawer>
      <Box component="main" sx={{ ml: { md: `${DRAWER_WIDTH}px` }, minWidth: 0, minHeight: '100vh', pt: '68px' }}>
        <Box sx={{ width: '100%', maxWidth: 1600, mx: 'auto', p: { xs: 2, sm: 3, lg: 4 } }}>
          {tab === 'Home' ? <Home username={username} tabs={tabs} open={setTab} /> : children(tab)}
        </Box>
      </Box>
    </Box>
  )
}
