import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, PackagePlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PageHeader } from '../components/PageHeader'
import { Dialog } from '../components/Dialog'
import { DeliveryForm } from '../components/DeliveryForm'
import { AdjustForm } from '../components/AdjustForm'
import { formatWhen } from '../lib/format'
import { sortVariants, variantLabel } from '../lib/stock'
import type { Movement, MovementType, Product } from '../lib/types'
import './stock.css'

const PRODUCT_SELECT =
  'id, name, category, image_url, buying_price, selling_price, active, ' +
  'variants(id, product_id, size, colour, sku, stock_qty, low_stock_threshold, active)'

const MOVE_SELECT =
  'id, variant_id, type, quantity, unit_cost, note, created_by, created_at, ' +
  'variants(size, colour, sku, products(name))'

const TYPE_LABEL: Record<MovementType, string> = {
  stock_in: 'Delivery',
  sale: 'Sale',
  return: 'Return',
  adjustment: 'Adjustment',
}

const BADGE_CLASS: Record<MovementType, string> = {
  stock_in: 'badge-delivery',
  sale: 'badge-sale',
  return: 'badge-return',
  adjustment: 'badge-adjustment',
}

type Filter = 'all' | MovementType
type DialogKind = 'delivery' | 'adjust' | null

export function Stock() {
  const [products, setProducts] = useState<Product[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [names, setNames] = useState<Map<string, string>>(new Map())
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [filter, setFilter] = useState<Filter>('all')
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase
        .from('products')
        .select(PRODUCT_SELECT)
        .eq('active', true)
        .order('name'),
      supabase
        .from('stock_movements')
        .select(MOVE_SELECT)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('profiles').select('id, full_name'),
    ]).then(([prod, moves, people]) => {
      if (cancelled) return
      const failure = prod.error ?? moves.error ?? people.error
      if (failure) {
        setLoadError(failure.message)
        setStatus('error')
        return
      }
      const productRows = (prod.data ?? []) as unknown as Product[]
      setProducts(
        productRows.map((p) => ({
          ...p,
          variants: sortVariants(p.variants.filter((v) => v.active)),
        })),
      )
      setMovements((moves.data ?? []) as unknown as Movement[])
      const people_ = (people.data ?? []) as unknown as {
        id: string
        full_name: string | null
      }[]
      setNames(new Map(people_.map((p) => [p.id, p.full_name ?? 'Unnamed'])))
      setStatus('ready')
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function reload() {
    setReloadKey((k) => k + 1)
  }

  const hasItems = products.some((p) => p.variants.length > 0)

  const shown = useMemo(
    () => movements.filter((m) => filter === 'all' || m.type === filter),
    [movements, filter],
  )

  function done(message: string) {
    setDialog(null)
    setNotice(message)
    reload()
  }

  const actions = (
    <div className="header-actions">
      <button
        className="btn"
        onClick={() => setDialog('delivery')}
        disabled={!hasItems}
      >
        <PackagePlus size={18} aria-hidden="true" />
        Record delivery
      </button>
      <button
        className="btn btn-ghost"
        onClick={() => setDialog('adjust')}
        disabled={!hasItems}
      >
        <ClipboardCheck size={18} aria-hidden="true" />
        Count or adjust
      </button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Stock in"
        intro="Record deliveries, correct counts and see every change to stock."
        action={actions}
      />

      {notice && (
        <p className="form-notice notice-top" role="status">
          {notice}
        </p>
      )}

      {status === 'loading' && <p className="muted">Loading stock…</p>}

      {status === 'error' && (
        <p className="form-error" role="alert">
          Could not load stock: {loadError}
        </p>
      )}

      {status === 'ready' && !hasItems && (
        <section className="empty">
          <p className="empty-title">Nothing to restock yet</p>
          <p>Add a product with at least one size or colour first.</p>
          <Link className="btn btn-small empty-action" to="/products">
            Go to Products
          </Link>
        </section>
      )}

      {status === 'ready' && hasItems && (
        <>
          <div className="history-head">
            <h2>Recent changes</h2>
            <select
              className="select"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              aria-label="Filter changes"
            >
              <option value="all">All changes</option>
              <option value="stock_in">Deliveries</option>
              <option value="sale">Sales</option>
              <option value="return">Returns</option>
              <option value="adjustment">Adjustments</option>
            </select>
          </div>

          {shown.length === 0 ? (
            <section className="empty">
              <p className="empty-title">No changes to show</p>
              <p>
                {filter === 'all'
                  ? 'Record a delivery and it will appear here.'
                  : 'Nothing of this kind has been recorded yet.'}
              </p>
            </section>
          ) : (
            <>
              <ul className="prod-list move-list">
                {shown.map((m) => {
                  const plus = m.quantity > 0
                  const who = m.created_by ? names.get(m.created_by) : undefined
                  return (
                    <li key={m.id}>
                      <span className="move-item">
                        <strong>{m.variants?.products?.name ?? 'Removed item'}</strong>
                        {m.variants && <small>{variantLabel(m.variants)}</small>}
                      </span>
                      <span className={plus ? 'move-qty plus' : 'move-qty minus'}>
                        {plus ? '+' : '\u2212'}
                        {Math.abs(m.quantity)}
                      </span>
                      <span className="move-meta">
                        <span className={`badge ${BADGE_CLASS[m.type]}`}>
                          {TYPE_LABEL[m.type]}
                        </span>
                        <small>
                          {formatWhen(m.created_at)}
                          {who && `, ${who}`}
                        </small>
                      </span>
                      <span className="move-note">{m.note}</span>
                    </li>
                  )
                })}
              </ul>
              {movements.length >= 100 && filter === 'all' && (
                <p className="summary">Showing the latest 100 changes.</p>
              )}
            </>
          )}
        </>
      )}

      <Dialog
        open={dialog === 'delivery'}
        onClose={() => setDialog(null)}
        title="Record delivery"
        wide
      >
        <DeliveryForm
          products={products}
          onSaved={done}
          onCancel={() => setDialog(null)}
        />
      </Dialog>

      <Dialog
        open={dialog === 'adjust'}
        onClose={() => setDialog(null)}
        title="Count or adjust"
      >
        <AdjustForm
          products={products}
          onSaved={done}
          onCancel={() => setDialog(null)}
        />
      </Dialog>
    </>
  )
}
