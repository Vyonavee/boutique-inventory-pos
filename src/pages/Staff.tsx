import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'
import { PageHeader } from '../components/PageHeader'
import { formatWhen } from '../lib/format'
import type { Role } from '../auth/context'
import './staff.css'

interface Member {
  id: string
  full_name: string | null
  email: string | null
  role: Role
  active: boolean
  created_at: string
}

export function Staff() {
  const { profile } = useAuth()
  const [members, setMembers] = useState<Member[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('profiles')
      .select('id, full_name, email, role, active, created_at')
      .order('created_at')
      .then(({ data, error: fetchError }) => {
        if (cancelled) return
        if (fetchError) {
          setLoadError(fetchError.message)
          setStatus('error')
          return
        }
        setMembers((data ?? []) as unknown as Member[])
        setStatus('ready')
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const nameOf = (m: Member) => m.full_name || m.email || 'Unnamed'

  async function change(
    m: Member,
    changes: { role?: Role; active?: boolean },
    message: string,
  ) {
    setBusyId(m.id)
    setError(null)
    setNotice(null)
    const { error: updateError } = await supabase
      .from('profiles')
      .update(changes)
      .eq('id', m.id)
    setBusyId(null)
    if (updateError) {
      setError(updateError.message)
      return
    }
    setNotice(message)
    setReloadKey((k) => k + 1)
  }

  function makeOwner(m: Member) {
    const ok = window.confirm(
      `Make ${nameOf(m)} an owner? Owners can see profit and costs and manage staff.`,
    )
    if (ok) change(m, { role: 'owner' }, `${nameOf(m)} is now an owner.`)
  }

  function makeAttendant(m: Member) {
    const ok = window.confirm(
      `Make ${nameOf(m)} an attendant? They will no longer see costs, reports or staff.`,
    )
    if (ok) change(m, { role: 'attendant' }, `${nameOf(m)} is now an attendant.`)
  }

  function switchOff(m: Member) {
    const ok = window.confirm(
      `Switch off ${nameOf(m)}? They will not be able to use the till until you approve them again.`,
    )
    if (ok) change(m, { active: false }, `${nameOf(m)} has been switched off.`)
  }

  const team = members.filter((m) => m.active)
  const waiting = members.filter((m) => !m.active)

  return (
    <>
      <PageHeader
        title="Staff"
        intro="Who can use the till, and what they can see."
      />

      <section className="info">
        <p className="info-title">Adding someone new</p>
        <p>
          Ask them to open the app and choose <strong>Create account</strong>. Their
          name will appear below under <strong>Waiting for approval</strong>, and
          you decide whether to let them in.
        </p>
      </section>

      {notice && (
        <p className="form-notice notice-top" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="form-error notice-top" role="alert">
          {error}
        </p>
      )}

      {status === 'loading' && <p className="muted">Loading staff…</p>}
      {status === 'error' && (
        <p className="form-error" role="alert">
          Could not load staff: {loadError}
        </p>
      )}

      {status === 'ready' && (
        <>
          {waiting.length > 0 && (
            <section className="report-block">
              <h2>Waiting for approval</h2>
              <ul className="prod-list staff-list">
                {waiting.map((m) => (
                  <li key={m.id} className="staff-row">
                    <span className="avatar staff-avatar" aria-hidden="true">
                      {nameOf(m).charAt(0).toUpperCase()}
                    </span>
                    <span className="staff-info">
                      <strong>{nameOf(m)}</strong>
                      <small>
                        {m.email && `${m.email}, `}signed up {formatWhen(m.created_at)}
                      </small>
                    </span>
                    <span className="staff-actions">
                      <button
                        className="btn btn-small"
                        disabled={busyId === m.id}
                        onClick={() =>
                          change(m, { active: true }, `${nameOf(m)} can now use the till.`)
                        }
                      >
                        Approve
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="report-note">
                If you don't know this person, leave them here. They can't see anything
                until you approve them.
              </p>
            </section>
          )}

          <section className="report-block">
            <h2>Your team</h2>
            <ul className="prod-list staff-list">
              {team.map((m) => {
                const me = m.id === profile?.id
                return (
                  <li key={m.id} className="staff-row">
                    <span className="avatar staff-avatar" aria-hidden="true">
                      {nameOf(m).charAt(0).toUpperCase()}
                    </span>
                    <span className="staff-info">
                      <strong>
                        {nameOf(m)}
                        {me && <span className="badge badge-muted you">You</span>}
                      </strong>
                      <small>{m.email}</small>
                    </span>
                    <span className="staff-role">
                      <span
                        className={
                          m.role === 'owner' ? 'badge badge-delivery' : 'badge badge-return'
                        }
                      >
                        {m.role === 'owner' ? 'Owner' : 'Attendant'}
                      </span>
                    </span>
                    <span className="staff-actions">
                      {!me && (
                        <>
                          {m.role === 'attendant' ? (
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={busyId === m.id}
                              onClick={() => makeOwner(m)}
                            >
                              Make owner
                            </button>
                          ) : (
                            <button
                              className="btn btn-ghost btn-small"
                              disabled={busyId === m.id}
                              onClick={() => makeAttendant(m)}
                            >
                              Make attendant
                            </button>
                          )}
                          <button
                            className="btn-text-danger staff-off"
                            disabled={busyId === m.id}
                            onClick={() => switchOff(m)}
                          >
                            Switch off
                          </button>
                        </>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
            <p className="report-note">
              <strong>Owners</strong> see everything: costs, profit, reports and staff.{' '}
              <strong>Attendants</strong> can sell, add customers and look up stock.
            </p>
          </section>
        </>
      )}
    </>
  )
}
