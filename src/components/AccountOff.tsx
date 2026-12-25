import { useAuth } from '../auth/useAuth'
import { SHOP_NAME } from '../brand'

// Shown to someone who is signed in but whose account is not switched on
export function AccountOff() {
  const { signOut } = useAuth()
  return (
    <div className="gate">
      <div className="gate-card">
        <span className="wordmark">{SHOP_NAME}</span>
        <h1>Your account isn't active yet</h1>
        <p>
          The owner needs to approve it before you can use the till. Ask them to
          open Staff and approve you, then check again.
        </p>
        <div className="form-actions">
          <button className="btn" onClick={() => window.location.reload()}>
            Check again
          </button>
          <button className="btn btn-ghost" onClick={() => signOut()}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
