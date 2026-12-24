import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Customer } from '../lib/types'

export function CustomerPicker({
  customers,
  value,
  onChange,
  onAdded,
}: {
  customers: Customer[]
  value: string
  onChange: (id: string) => void
  onAdded: (customer: Customer) => void
}) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!name.trim()) {
      setError('Enter the customer name.')
      return
    }
    setBusy(true)
    setError(null)
    const { data, error: insertError } = await supabase
      .from('customers')
      .insert({ name: name.trim(), phone: phone.trim() || null })
      .select('id, name, phone')
      .single()
    setBusy(false)
    if (insertError || !data) {
      setError(insertError?.message ?? 'Could not save the customer.')
      return
    }
    onAdded(data as Customer)
    setAdding(false)
    setName('')
    setPhone('')
  }

  if (adding) {
    return (
      <div className="new-customer">
        <div className="field-row">
          <div className="field">
            <label htmlFor="nc-name">Name</label>
            <input
              id="nc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="nc-phone">Phone</label>
            <input
              id="nc-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0712 345 678"
              autoComplete="off"
            />
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions new-customer-actions">
          <button
            className="btn btn-small"
            type="button"
            onClick={save}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save customer'}
          </button>
          <button
            className="btn btn-ghost btn-small"
            type="button"
            onClick={() => setAdding(false)}
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="customer-row">
      <select
        className="select select-full"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Customer"
      >
        <option value="">No customer</option>
        {customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.phone ? ` (${c.phone})` : ''}
          </option>
        ))}
      </select>
      <button className="link-btn" type="button" onClick={() => setAdding(true)}>
        New customer
      </button>
    </div>
  )
}
