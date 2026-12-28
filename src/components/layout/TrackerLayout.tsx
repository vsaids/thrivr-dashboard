import { useState, type ReactNode } from 'react'
import {
  AdminPanelSettingsRounded,
  CalendarMonthRounded,
  ChecklistRounded,
  DashboardRounded,
  DescriptionRounded,
  EditNoteRounded,
  FavoriteRounded,
  LogoutRounded,
  MenuRounded,
  PhoneIphoneRounded,
  ScienceRounded,
  SettingsRounded,
  UploadFileRounded,
} from '@mui/icons-material'
import {
  AppBar,
  Avatar,
  Box,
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
  ['Dashboard', DashboardRounded],
  ['Calendar', CalendarMonthRounded],
  ['Daily log', EditNoteRounded],
  ['Labs', ScienceRounded],
  ['Upload', UploadFileRounded],
  ['Documents', DescriptionRounded],
  ['Carrier', PhoneIphoneRounded],
  ['Checklist', ChecklistRounded],
  ['Settings', SettingsRounded],
] as const
const ADMIN_TAB = ['Admin', AdminPanelSettingsRounded] as const
const DRAWER_WIDTH = 264

export type Tab = (typeof TABS)[number][0] | (typeof ADMIN_TAB)[0]

interface TrackerLayoutProps {
  storageDescription: string
  username: string
  email: string
  isAdmin: boolean
  onSignOut: () => void
  children: (tab: Tab) => ReactNode
}

export function TrackerLayout({ storageDescription, username, email, isAdmin, onSignOut, children }: TrackerLayoutProps) {
  const [tab, setTab] = useState<Tab>('Dashboard')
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
          {children(tab)}
        </Box>
      </Box>
    </Box>
  )
}
