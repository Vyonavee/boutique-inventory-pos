import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { formatKES, formatWhen } from '../lib/format'
import { variantLabel } from '../lib/stock'
import { METHOD_LABEL } from '../lib/receipt'
import type { PayMethod } from '../lib/receipt'

interface SaleRow {
  id: string
  created_at: string
  total: number
  amount_paid: number
  payment_method: PayMethod
  sale_items: {
    quantity: number
    variants: {
      size: string | null
      colour: string | null
      products: { name: string } | null
    } | null
  }[]
}

interface PaymentRow {
  id: string
  created_at: string
  amount: number
  method: 'cash' | 'mpesa'
  mpesa_code: string | null
  note: string | null
}

type Entry =
  | { kind: 'sale'; id: string; at: string; row: SaleRow }
  | { kind: 'payment'; id: string; at: string; row: PaymentRow }

// Everything a customer bought and paid, newest first
export function CustomerStatement({
  customerId,
  refreshKey,
}: {
  customerId: string
  refreshKey: number
}) {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase
        .from('sales')
        .select(
          'id, created_at, total, amount_paid, payment_method, ' +
            'sale_items(quantity, variants(size, colour, products(name)))',
        )
        .eq('customer_id', customerId),
      supabase
        .from('customer_payments')
        .select('id, created_at, amount, method, mpesa_code, note')
        .eq('customer_id', customerId),
    ]).then(([sales, payments]) => {
      if (cancelled) return
      const failure = sales.error ?? payments.error
      if (failure) {
        setError(failure.message)
        return
      }
      const all: Entry[] = [
        ...((sales.data ?? []) as unknown as SaleRow[]).map(
          (row): Entry => ({ kind: 'sale', id: row.id, at: row.created_at, row }),
        ),
        ...((payments.data ?? []) as unknown as PaymentRow[]).map(
          (row): Entry => ({ kind: 'payment', id: row.id, at: row.created_at, row }),
        ),
      ]
      all.sort((a, b) => b.at.localeCompare(a.at))
      setEntries(all)
    })
    return () => {
      cancelled = true
    }
  }, [customerId, refreshKey])

  if (error) {
    return (
      <p className="form-error" role="alert">
        {error}
      </p>
    )
  }
  if (!entries) return <p className="muted">Loading history…</p>
  if (entries.length === 0) {
    return <p className="muted">No purchases yet.</p>
  }

  return (
    <ul className="statement">
      {entries.map((e) => {
        if (e.kind === 'payment') {
          const p = e.row
          return (
            <li key={`p-${e.id}`}>
              <span className="st-when">{formatWhen(e.at)}</span>
              <span className="st-what">
                <strong>Payment received</strong>
                <small>
                  {p.method === 'mpesa' ? 'M-Pesa' : 'Cash'}
                  {p.mpesa_code && `, ${p.mpesa_code}`}
                  {p.note && `, ${p.note}`}
                </small>
              </span>
              <span className="st-amt st-in">{formatKES(p.amount)}</span>
            </li>
          )
        }
        const s = e.row
        const owing = s.total - s.amount_paid
        const items = s.sale_items
          .map(
            (i) =>
              `${i.quantity} x ${i.variants?.products?.name ?? 'Item'}` +
              (i.variants ? ` (${variantLabel(i.variants)})` : ''),
          )
          .join(', ')
        return (
          <li key={`s-${e.id}`}>
            <span className="st-when">{formatWhen(e.at)}</span>
            <span className="st-what">
              <strong>Sale, {formatKES(s.total)}</strong>
              <small>{items}</small>
            </span>
            <span className="st-amt">
              {METHOD_LABEL[s.payment_method]}
              {owing > 0 && <small className="st-owed">{formatKES(owing)} on credit</small>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
