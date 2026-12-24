import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { Customer } from '../lib/types'

export function CustomerForm({
  customer,
  onSaved,
  onCancel,
}: {
  customer: Customer | null
  onSaved: (message: string) => void
  onCancel: () => void
}) {
  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const row = { name: name.trim(), phone: phone.trim() || null }
    const result = customer
      ? await supabase.from('customers').update(row).eq('id', customer.id)
      : await supabase.from('customers').insert(row)
    setBusy(false)
    if (result.error) {
      setError(result.error.message)
      return
    }
    onSaved(customer ? `${row.name} was updated.` : `${row.name} was added.`)
  }

  return (
    <form onSubmit={save}>
      <div className="field">
        <label htmlFor="c-name">Name</label>
        <input
          id="c-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          required
        />
      </div>
      <div className="field">
        <label htmlFor="c-phone">Phone (used for WhatsApp receipts and reminders)</label>
        <input
          id="c-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0712 345 678"
          autoComplete="off"
        />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : customer ? 'Save changes' : 'Add customer'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
