import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { variantLabel } from '../lib/stock'
import { VariantSelect } from './VariantSelect'
import type { Product } from '../lib/types'

const REASONS = [
  'Stock count correction',
  'Damaged',
  'Lost or stolen',
  'Found',
  'Other',
]

export function AdjustForm({
  products,
  onSaved,
  onCancel,
}: {
  products: Product[]
  onSaved: (message: string) => void
  onCancel: () => void
}) {
  const [variantId, setVariantId] = useState('')
  const [counted, setCounted] = useState('')
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const product = products.find((p) => p.variants.some((v) => v.id === variantId))
  const variant = product?.variants.find((v) => v.id === variantId)
  const countedNum = counted === '' ? null : Math.floor(Number(counted))
  const diff =
    variant && countedNum !== null && countedNum >= 0
      ? countedNum - variant.stock_qty
      : null

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (!variant || !product) {
      setError('Choose the item you counted.')
      return
    }
    if (countedNum === null || countedNum < 0 || Number.isNaN(countedNum)) {
      setError('Enter the quantity you counted, 0 or more.')
      return
    }
    if (diff === 0 || diff === null) {
      setError('The count matches the system, so there is nothing to change.')
      return
    }

    setBusy(true)
    const { error: insertError } = await supabase.from('stock_movements').insert({
      variant_id: variant.id,
      type: 'adjustment',
      quantity: diff,
      note: `${reason}${note.trim() ? `: ${note.trim()}` : ''} (counted ${countedNum}, system had ${variant.stock_qty})`,
    })
    setBusy(false)
    if (insertError) {
      setError(insertError.message)
      return
    }
    onSaved(`${product.name}, ${variantLabel(variant)} is now ${countedNum} in stock.`)
  }

  return (
    <form onSubmit={save}>
      <div className="field">
        <label htmlFor="a-item">Item</label>
        <VariantSelect
          id="a-item"
          products={products}
          value={variantId}
          onChange={setVariantId}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor="a-counted">Quantity counted</label>
          <input
            id="a-counted"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            value={counted}
            onChange={(e) => setCounted(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="a-reason">Reason</label>
          <select
            id="a-reason"
            className="select select-full"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          >
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {variant && diff !== null && (
        <p className={diff === 0 ? 'hint hint-neutral' : 'hint'}>
          {diff === 0
            ? 'This matches what the system has. No change needed.'
            : diff > 0
              ? `The system has ${variant.stock_qty}. This adds ${diff} to stock.`
              : `The system has ${variant.stock_qty}. This removes ${-diff} from stock.`}
        </p>
      )}

      <div className="field">
        <label htmlFor="a-note">Note (optional)</label>
        <input
          id="a-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Torn at the seam"
        />
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Update stock'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
