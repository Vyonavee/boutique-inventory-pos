import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { SHOP_NAME } from '../brand'
import './reset.css'

// The page people land on from the "choose a new password" email.
// Supabase signs them in through the link, so we just ask for the new password.
export function ResetPassword() {
  const { session, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loading) {
    return (
      <div className="splash" role="status">
        Loading
      </div>
    )
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setBusy(true)
    const result = await updatePassword(password)
    setBusy(false)
    if (result.error) {
      setError(result.error)
      return
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="gate">
      <div className="gate-card">
        <span className="wordmark">{SHOP_NAME}</span>

        {!session ? (
          <>
            <h1>This link has expired</h1>
            <p>
              Reset links only work once and for a short time. Go back to sign in and
              ask for a new one.
            </p>
            <Link className="btn" to="/login">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={save}>
            <h1>Choose a new password</h1>
            <div className="field">
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <p className="field-help">Use at least 8 characters.</p>
            </div>
            <div className="field">
              <label htmlFor="confirm-password">Type it again</label>
              <input
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-block" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
