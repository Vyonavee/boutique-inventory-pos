import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { formatKES } from '../lib/format'

type Method = 'cash' | 'mpesa'

export function PaymentForm({
  customerId,
  customerName,
  balance,
  onSaved,
  onCancel,
}: {
  customerId: string
  customerName: string
  balance: number
  onSaved: (message: string) => void
  onCancel: () => void
}) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<Method>('cash')
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const amt = Number(amount)
    if (!(amt > 0)) {
      setError('Enter the amount the customer paid.')
      return
    }
    if (amt - balance > 0.005) {
      setError(`That is more than the balance owing (${formatKES(balance)}).`)
      return
    }

    setBusy(true)
    const { error: insertError } = await supabase.from('customer_payments').insert({
      customer_id: customerId,
      amount: amt,
      method,
      mpesa_code: method === 'mpesa' ? code.trim().toUpperCase() || null : null,
      note: note.trim() || null,
    })
    setBusy(false)
    if (insertError) {
      setError(insertError.message)
      return
    }
    const left = Math.max(0, balance - amt)
    onSaved(
      `Payment of ${formatKES(amt)} recorded for ${customerName}. ` +
        (left < 0.005 ? 'The balance is now cleared.' : `Balance left: ${formatKES(left)}.`),
    )
  }

  return (
    <form onSubmit={save}>
      <p className="muted pay-owing">
        {customerName} owes {formatKES(balance)}.
      </p>

      <div className="field">
        <label htmlFor="pay-amount">Amount paid (KES)</label>
        <input
          id="pay-amount"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
        <button
          className="link-btn pay-full"
          type="button"
          onClick={() => setAmount(String(balance))}
        >
          Pay the full balance
        </button>
      </div>

      <div className="pay-label" id="pm-label">
        How did they pay?
      </div>
      <div className="methods methods-two" role="radiogroup" aria-labelledby="pm-label">
        {(['cash', 'mpesa'] as Method[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={method === m}
            className={method === m ? 'method method-on' : 'method'}
            onClick={() => setMethod(m)}
          >
            {m === 'cash' ? 'Cash' : 'M-Pesa'}
          </button>
        ))}
      </div>

      {method === 'mpesa' && (
        <div className="field">
          <label htmlFor="pay-code">M-Pesa code (optional)</label>
          <input
            id="pay-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="e.g. SLK4X2P9QA"
            autoCapitalize="characters"
            autoComplete="off"
          />
        </div>
      )}

      <div className="field">
        <label htmlFor="pay-note">Note (optional)</label>
        <input
          id="pay-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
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
          {busy ? 'Saving…' : 'Record payment'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
