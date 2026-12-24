import { NavLink, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  ShoppingBag,
  Shirt,
  PackagePlus,
  Users,
  TrendingUp,
  ShieldCheck,
  LogOut,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { SHOP_NAME } from '../brand'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  ownerOnly?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/sales', label: 'Sell', icon: ShoppingBag },
  { to: '/products', label: 'Products', icon: Shirt },
  { to: '/stock', label: 'Stock in', icon: PackagePlus, ownerOnly: true },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/reports', label: 'Reports', icon: TrendingUp, ownerOnly: true },
  { to: '/staff', label: 'Staff', icon: ShieldCheck, ownerOnly: true },
]

export function Layout() {
  const { session, profile, signOut } = useAuth()
  const isOwner = profile?.role === 'owner'
  const items = NAV.filter((item) => !item.ownerOnly || isOwner)
  const name = profile?.full_name || session?.user.email || 'Signed in'

  return (
    <div className="shell">
      <header className="topbar">
        <span className="wordmark">{SHOP_NAME}</span>
        <button
          className="icon-btn"
          onClick={() => signOut()}
          aria-label="Sign out"
        >
          <LogOut size={18} />
        </button>
      </header>

      <aside className="sidebar">
        <div className="brand">
          <span className="wordmark">{SHOP_NAME}</span>
          <span className="brand-sub">Stock and sales</span>
        </div>

        <nav className="nav" aria-label="Main">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="who">
          <div className="who-text">
            <strong>{name}</strong>
            <span>{isOwner ? 'Owner' : 'Attendant'}</span>
          </div>
          <button
            className="icon-btn"
            onClick={() => signOut()}
            aria-label="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
