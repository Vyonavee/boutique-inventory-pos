import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { SHOP_NAME } from '../brand'

type Mode = 'signin' | 'signup' | 'forgot'

export function Login() {
  const { session, loading, signIn, signUp, resetPassword } = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && session) return <Navigate to="/" replace />

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)

    if (mode === 'forgot') {
      const result = await resetPassword(email.trim())
      setBusy(false)
      if (result.error) {
        setError(result.error)
      } else {
        // The same message whether or not the email has an account
        setNotice(
          'If that email has an account, a link to choose a new password is on its way.',
        )
      }
      return
    }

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
  const isForgot = mode === 'forgot'

  const heading = isForgot
    ? 'Reset your password'
    : isSignIn
      ? 'Welcome back'
      : 'Create an account'
  const sub = isForgot
    ? 'Enter your email and we will send you a link to choose a new password.'
    : isSignIn
      ? 'Sign in to open the till and check stock.'
      : 'The first account created becomes the owner. Accounts after that wait for the owner to approve them.'
  const submitLabel = isForgot
    ? busy
      ? 'Sending…'
      : 'Send reset link'
    : isSignIn
      ? busy
        ? 'Signing in…'
        : 'Sign in'
      : busy
        ? 'Creating account…'
        : 'Create account'

  return (
    <div className="login">
      <section className="login-brand">
        <span className="wordmark wordmark-xl">{SHOP_NAME}</span>
        <p>Stock, sales and credit, kept in one place.</p>
      </section>

      <section className="login-side">
        <div className="tag-wrap">
          <form className="tag" onSubmit={handleSubmit}>
            <h1>{heading}</h1>
            <p className="tag-sub">{sub}</p>

            {mode === 'signup' && (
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

            {!isForgot && (
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignIn ? 'current-password' : 'new-password'}
                  minLength={isSignIn ? undefined : 8}
                  required
                />
                {!isSignIn && (
                  <p className="field-help">Use at least 8 characters.</p>
                )}
              </div>
            )}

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
              {submitLabel}
            </button>

            {isSignIn && (
              <button
                className="link-btn"
                type="button"
                onClick={() => switchTo('forgot')}
              >
                Forgot your password?
              </button>
            )}

            <button
              className="link-btn"
              type="button"
              onClick={() => switchTo(isSignIn ? 'signup' : 'signin')}
            >
              {isSignIn
                ? 'Need an account? Create one'
                : isForgot
                  ? 'Back to sign in'
                  : 'Already have an account? Sign in'}
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
