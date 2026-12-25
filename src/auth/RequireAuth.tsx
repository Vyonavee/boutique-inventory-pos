import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'
import type { Role } from './context'
import { AccountOff } from '../components/AccountOff'

// Wrap routes with this to keep signed-out people out.
// Pass role="owner" to keep attendants out as well.
export function RequireAuth({ role }: { role?: Role }) {
  const { session, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="splash" role="status">
        Loading
      </div>
    )
  }
  if (!session) return <Navigate to="/login" replace />
  if (profile && !profile.active) return <AccountOff />
  if (role && profile?.role !== role) return <Navigate to="/" replace />
  return <Outlet />
}
