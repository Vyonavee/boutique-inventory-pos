import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { SHOP_NAME } from '../brand'

type Mode = 'signin' | 'signup'

export function Login() {
  const { session, loading, signIn, signUp } = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && session) return <Navigate to="/" replace />

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    const result =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(fullName.trim(), email, password)
    setBusy(false)
    if (result.error) {
      setError(result.error)
    } else if (result.notice) {
      setNotice(result.notice)
      setMode('signin')
    }
  }

  const isSignIn = mode === 'signin'

  return (
    <div className="login">
      <section className="login-brand">
        <span className="wordmark wordmark-xl">{SHOP_NAME}</span>
        <p>Stock, sales and credit, kept in one place.</p>
      </section>

      <section className="login-side">
        <div className="tag-wrap">
          <form className="tag" onSubmit={handleSubmit}>
            <h1>{isSignIn ? 'Welcome back' : 'Create an account'}</h1>
            <p className="tag-sub">
              {isSignIn
                ? 'Sign in to open the till and check stock.'
                : 'The first account created becomes the owner. Accounts after that wait for the owner to approve them.'}
            </p>

            {!isSignIn && (
              <div className="field">
                <label htmlFor="full-name">Full name</label>
                <input
                  id="full-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isSignIn ? 'current-password' : 'new-password'}
                minLength={6}
                required
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="form-notice" role="status">
                {notice}
              </p>
            )}

            <button className="btn btn-block" type="submit" disabled={busy}>
              {busy
                ? isSignIn
                  ? 'Signing in…'
                  : 'Creating account…'
                : isSignIn
                  ? 'Sign in'
                  : 'Create account'}
            </button>

            <button
              className="link-btn"
              type="button"
              onClick={() => {
                setMode(isSignIn ? 'signup' : 'signin')
                setError(null)
                setNotice(null)
              }}
            >
              {isSignIn
                ? 'Need an account? Create one'
                : 'Already have an account? Sign in'}
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
