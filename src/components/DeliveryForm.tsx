import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { VariantSelect } from './VariantSelect'
import type { Product } from '../lib/types'

interface Line {
  key: number
  variantId: string
  qty: string
  cost: string
}

export function DeliveryForm({
  products,
  onSaved,
  onCancel,
}: {
  products: Product[]
  onSaved: (message: string) => void
  onCancel: () => void
}) {
  const [lines, setLines] = useState<Line[]>([
    { key: 1, variantId: '', qty: '', cost: '' },
  ])
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const nextKey = useRef(2)

  const productByVariant = useMemo(
    () =>
      new Map(
        products.flatMap((p) => p.variants.map((v) => [v.id, p] as const)),
      ),
    [products],
  )

  function update(key: number, changes: Partial<Line>) {
    setLines((current) =>
      current.map((l) => (l.key === key ? { ...l, ...changes } : l)),
    )
  }

  function chooseItem(key: number, variantId: string) {
    // Suggest the product's usual buying price as the cost
    const price = productByVariant.get(variantId)?.buying_price
    update(key, { variantId, cost: price === undefined ? '' : String(price) })
  }

  function addLine() {
    const key = nextKey.current++
    setLines((current) => [...current, { key, variantId: '', qty: '', cost: '' }])
  }

  function removeLine(key: number) {
    setLines((current) =>
      current.length === 1 ? current : current.filter((l) => l.key !== key),
    )
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const rows = []
    let pieces = 0
    for (const [i, l] of lines.entries()) {
      if (!l.variantId && !l.qty) continue // an empty line is ignored
      const qty = Math.floor(Number(l.qty))
      if (!l.variantId || !(qty >= 1)) {
        setError(`Check line ${i + 1}: choose an item and a quantity of 1 or more.`)
        return
      }
      pieces += qty
      rows.push({
        variant_id: l.variantId,
        type: 'stock_in' as const,
        quantity: qty,
        unit_cost: l.cost === '' ? null : Number(l.cost),
        note: note.trim() || null,
      })
    }
    if (rows.length === 0) {
      setError('Add at least one item with a quantity.')
      return
    }

    setBusy(true)
    // One request, so the whole delivery is saved or none of it is
    const { error: insertError } = await supabase
      .from('stock_movements')
      .insert(rows)
    setBusy(false)
    if (insertError) {
      setError(insertError.message)
      return
    }
    onSaved(
      `Delivery recorded: ${pieces} ${pieces === 1 ? 'piece' : 'pieces'} across ${rows.length} ${rows.length === 1 ? 'item' : 'items'}.`,
    )
  }

  return (
    <form onSubmit={save}>
      <div className="field">
        <label htmlFor="d-note">Supplier or note (optional)</label>
        <input
          id="d-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Gikomba, Mama Jane"
        />
      </div>

      <div className="lines">
        {lines.map((l, i) => (
          <div className="line" key={l.key}>
            <label className="line-field line-item">
              <span>Item</span>
              <VariantSelect
                products={products}
                value={l.variantId}
                onChange={(id) => chooseItem(l.key, id)}
              />
            </label>
            <label className="line-field">
              <span>Quantity</span>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={l.qty}
                onChange={(e) => update(l.key, { qty: e.target.value })}
              />
            </label>
            <label className="line-field">
              <span>Cost each (KES)</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={l.cost}
                onChange={(e) => update(l.key, { cost: e.target.value })}
              />
            </label>
            <button
              className="icon-btn icon-btn-dark line-remove"
              type="button"
              onClick={() => removeLine(l.key)}
              disabled={lines.length === 1}
              aria-label={`Remove line ${i + 1}`}
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>

      <button className="link-btn add-line" type="button" onClick={addLine}>
        <Plus size={15} aria-hidden="true" /> Add another item
      </button>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="form-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Record delivery'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
