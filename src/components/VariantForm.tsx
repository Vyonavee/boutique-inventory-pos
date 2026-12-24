import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { makeSku } from '../lib/stock'
import type { Product } from '../lib/types'

export function VariantForm({
  product,
  onAdded,
}: {
  product: Product
  onAdded: () => void
}) {
  const [size, setSize] = useState('')
  const [colour, setColour] = useState('')
  const [qty, setQty] = useState('0')
  const [threshold, setThreshold] = useState('2')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const listId = `sizes-${product.id}`

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    const s = size.trim()
    const c = colour.trim()
    if (!s && !c) {
      setError('Add a size or a colour.')
      return
    }
    const clash = product.variants.some(
      (v) =>
        v.active &&
        (v.size ?? '').toLowerCase() === s.toLowerCase() &&
        (v.colour ?? '').toLowerCase() === c.toLowerCase(),
    )
    if (clash) {
      setError('That size and colour already exists for this product.')
      return
    }

    const quantity = Math.max(0, Math.floor(Number(qty) || 0))
    setBusy(true)
    const { data, error: insertError } = await supabase
      .from('variants')
      .insert({
        product_id: product.id,
        size: s || null,
        colour: c || null,
        sku: makeSku(product.name),
        low_stock_threshold: Math.max(0, Math.floor(Number(threshold) || 0)),
      })
      .select('id')
      .single()

    if (insertError || !data) {
      setBusy(false)
      setError(insertError?.message ?? 'Could not add it. Try again.')
      return
    }

    // Starting stock goes through the stock ledger like every other change
    if (quantity > 0) {
      const { error: moveError } = await supabase.from('stock_movements').insert({
        variant_id: data.id,
        type: 'stock_in',
        quantity,
        unit_cost: product.buying_price,
        note: 'Opening stock',
      })
      if (moveError) {
        setBusy(false)
        setError(`Added, but the starting quantity failed: ${moveError.message}`)
        onAdded()
        return
      }
    }

    setBusy(false)
    setSize('')
    setColour('')
    setQty('0')
    onAdded()
  }

  return (
    <form className="variant-form" onSubmit={add}>
      <div className="field">
        <label htmlFor={`v-size-${product.id}`}>Size</label>
        <input
          id={`v-size-${product.id}`}
          list={listId}
          value={size}
          onChange={(e) => setSize(e.target.value)}
          placeholder="M"
        />
        <datalist id={listId}>
          {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One size'].map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div className="field">
        <label htmlFor={`v-colour-${product.id}`}>Colour</label>
        <input
          id={`v-colour-${product.id}`}
          value={colour}
          onChange={(e) => setColour(e.target.value)}
          placeholder="Red"
        />
      </div>
      <div className="field">
        <label htmlFor={`v-qty-${product.id}`}>Starting quantity</label>
        <input
          id={`v-qty-${product.id}`}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`v-low-${product.id}`}>Low-stock alert at</label>
        <input
          id={`v-low-${product.id}`}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
        />
      </div>
      <button className="btn btn-small" type="submit" disabled={busy}>
        {busy ? 'Adding…' : 'Add size'}
      </button>
      {error && (
        <p className="form-error variant-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
