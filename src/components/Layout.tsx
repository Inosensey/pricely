import { NavLink, Outlet, useLocation } from 'react-router'
import { copy } from '../copy'
import BusinessSwitcher from './BusinessSwitcher'
import UpdatePrompt from './UpdatePrompt'
import WhatsNew from './WhatsNew'

const NAV = [
  { to: '/', label: copy.nav.dashboard, end: true },
  { to: '/products', label: copy.nav.products, end: false },
  { to: '/shared', label: copy.nav.shared, end: false },
  { to: '/simulator', label: copy.nav.simulator, end: false },
  { to: '/history', label: copy.nav.history, end: false },
  { to: '/settings', label: copy.nav.settings, end: false },
]

const linkClass = (active: boolean, layout: 'side' | 'bottom') =>
  [
    'text-sm font-medium transition-colors',
    layout === 'side' ? 'rounded-lg px-3 py-2.5' : 'flex-1 py-3 text-center',
    active ? 'bg-elevated text-accent' : 'text-ink-muted hover:text-ink',
  ].join(' ')

export default function Layout() {
  const { pathname } = useLocation()
  // The product form is a focused task with its own bottom bar,
  // so the phone tab bar is hidden there (the form has a "← Products" link).
  const isFocusMode = pathname.startsWith('/products/')

  return (
    <div className="min-h-screen md:flex">
      {/* Sidebar on desktop */}
      <aside className="hidden w-56 shrink-0 flex-col gap-1 border-r border-line bg-surface p-4 md:flex">
        <div className="mb-2 px-3 text-base font-bold">{copy.appName}</div>
        <BusinessSwitcher className="mb-3" />
        <nav className="flex flex-col gap-1">
          {NAV.map((navItem) => (
            <NavLink
              key={navItem.to}
              to={navItem.to}
              end={navItem.end}
              className={({ isActive }) => linkClass(isActive, 'side')}
            >
              {navItem.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Business picker on phones */}
      {!isFocusMode && (
        <div className="border-b border-line bg-surface px-4 py-2 md:hidden">
          <BusinessSwitcher />
        </div>
      )}

      <main className={`min-w-0 flex-1 p-4 md:p-8 ${isFocusMode ? 'pb-0 md:pb-4' : 'pb-24 md:pb-8'}`}>
        <div className="mx-auto max-w-3xl">
          <Outlet />
        </div>
      </main>

      {/* Tab bar on phones */}
      {!isFocusMode && (
        <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-line bg-surface md:hidden">
          {NAV.map((navItem) => (
            <NavLink
              key={navItem.to}
              to={navItem.to}
              end={navItem.end}
              className={({ isActive }) => linkClass(isActive, 'bottom')}
            >
              {navItem.label}
            </NavLink>
          ))}
        </nav>
      )}

      {/* Shows once after an update; waits while an item is being edited */}
      <WhatsNew blocked={isFocusMode} />
      <UpdatePrompt />
    </div>
  )
}
