import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/useAuth'
import { PageHeader } from '../components/PageHeader'
import { Dialog } from '../components/Dialog'
import { ProductForm } from '../components/ProductForm'
import { VariantForm } from '../components/VariantForm'
import { formatKES } from '../lib/format'
import { sortVariants, stockStatus, variantLabel } from '../lib/stock'
import type { Product, Variant } from '../lib/types'
import './products.css'

const SELECT =
  'id, name, category, image_url, buying_price, selling_price, active, ' +
  'variants(id, product_id, size, colour, sku, stock_qty, low_stock_threshold, active)'

type DialogState = { kind: 'new' } | { kind: 'edit'; product: Product } | null

export function Products() {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'

  const [products, setProducts] = useState<Product[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  const [expanded, setExpanded] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [photoView, setPhotoView] = useState<{ url: string; name: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('products')
      .select(SELECT)
      .order('name')
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setLoadError(error.message)
          setStatus('error')
          return
        }
        const rows = (data ?? []) as unknown as Product[]
        setProducts(
          rows.map((p) => ({
            ...p,
            variants: sortVariants(p.variants.filter((v) => v.active)),
          })),
        )
        setStatus('ready')
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function reload() {
    setReloadKey((k) => k + 1)
  }

  const categories = useMemo(
    () =>
      [...new Set(products.map((p) => p.category).filter((c): c is string => !!c))].sort(),
    [products],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (!showArchived && !p.active) return false
      if (category && p.category !== category) return false
      if (lowOnly && !p.variants.some((v) => stockStatus(v) !== 'ok')) return false
      if (!q) return true
      const haystack = [
        p.name,
        p.category ?? '',
        ...p.variants.flatMap((v) => [v.size ?? '', v.colour ?? '', v.sku ?? '']),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [products, query, category, lowOnly, showArchived])

  const pieces = visible.reduce(
    (sum, p) => sum + p.variants.reduce((s, v) => s + v.stock_qty, 0),
    0,
  )

  async function removeVariant(v: Variant) {
    const label = variantLabel(v)
    if (!window.confirm(`Remove ${label}? Its sales and stock history is kept.`)) return
    setActionError(null)
    const { error } = await supabase
      .from('variants')
      .update({ active: false })
      .eq('id', v.id)
    if (error) setActionError(error.message)
    else reload()
  }

  function clearFilters() {
    setQuery('')
    setCategory('')
    setLowOnly(false)
  }

  const addButton = isOwner ? (
    <button className="btn" onClick={() => setDialog({ kind: 'new' })}>
      <Plus size={18} aria-hidden="true" />
      Add product
    </button>
  ) : undefined

  return (
    <>
      <PageHeader
        title="Products"
        intro="Everything the shop sells, with its sizes and colours."
        action={addButton}
      />

      {status === 'loading' && <p className="muted">Loading products…</p>}

      {status === 'error' && (
        <p className="form-error" role="alert">
          Could not load products: {loadError}
        </p>
      )}

      {status === 'ready' && products.length === 0 && (
        <section className="empty">
          <p className="empty-title">No products yet</p>
          <p>
            {isOwner
              ? 'Add your first piece, then give it sizes and colours.'
              : 'The owner has not added any products yet.'}
          </p>
          {isOwner && (
            <button
              className="btn btn-small empty-action"
              onClick={() => setDialog({ kind: 'new' })}
            >
              Add your first product
            </button>
          )}
        </section>
      )}

      {status === 'ready' && products.length > 0 && (
        <>
          <div className="toolbar">
            <div className="search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, size, colour or code"
                aria-label="Search products"
              />
            </div>
            <select
              className="select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
              />
              Low stock only
            </label>
            {isOwner && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
                Show archived
              </label>
            )}
          </div>

          <p className="summary">
            {visible.length} {visible.length === 1 ? 'product' : 'products'},{' '}
            {pieces} {pieces === 1 ? 'piece' : 'pieces'} in stock
          </p>

          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}

          {visible.length === 0 ? (
            <section className="empty">
              <p className="empty-title">Nothing matches</p>
              <p>Try a different search, or clear the filters.</p>
              <button
                className="btn btn-ghost btn-small empty-action"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            </section>
          ) : (
            <div className="prod-list">
              {visible.map((p) => {
                const open = expanded === p.id
                const total = p.variants.reduce((s, v) => s + v.stock_qty, 0)
                const needsAttention = p.variants.some((v) => stockStatus(v) !== 'ok')
                const photo = p.image_url
                return (
                  <article
                    key={p.id}
                    className={p.active ? 'prod' : 'prod prod-archived'}
                  >
                    <div className="prod-head">
                      {photo ? (
                        <button
                          className="thumb"
                          aria-label={`View photo of ${p.name}`}
                          onClick={() => setPhotoView({ url: photo, name: p.name })}
                        >
                          <img src={photo} alt="" loading="lazy" />
                        </button>
                      ) : (
                        <span className="thumb thumb-empty" aria-hidden="true">
                          {p.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <button
                        className="prod-toggle"
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? null : p.id)}
                      >
                        <span className="prod-name">
                          <strong>{p.name}</strong>
                          {p.category && <span>{p.category}</span>}
                        </span>
                        <span className="prod-stock">
                          {p.variants.length === 0 ? (
                            <span className="muted">No sizes yet</span>
                          ) : (
                            <>
                              {total} in stock
                              {needsAttention && (
                                <span className="badge badge-low">Restock</span>
                              )}
                            </>
                          )}
                          {!p.active && (
                            <span className="badge badge-muted">Archived</span>
                          )}
                        </span>
                        <span className="prod-price">
                          {formatKES(p.selling_price)}
                          {isOwner && <small>cost {formatKES(p.buying_price)}</small>}
                        </span>
                        <ChevronDown className="chev" size={18} aria-hidden="true" />
                      </button>
                      {isOwner && (
                        <button
                          className="icon-btn icon-btn-dark"
                          aria-label={`Edit ${p.name}`}
                          onClick={() => setDialog({ kind: 'edit', product: p })}
                        >
                          <Pencil size={17} />
                        </button>
                      )}
                    </div>

                    {open && (
                      <div className="variants">
                        {p.variants.length === 0 ? (
                          <p className="muted variants-empty">
                            No sizes or colours yet.
                            {isOwner && ' Add the first one below.'}
                          </p>
                        ) : (
                          <ul className="variant-list">
                            {p.variants.map((v) => {
                              const s = stockStatus(v)
                              return (
                                <li key={v.id}>
                                  <span className="variant-label">
                                    {variantLabel(v)}
                                  </span>
                                  <span className="variant-sku">{v.sku}</span>
                                  <span className={`stock stock-${s}`}>
                                    {v.stock_qty}
                                    {s === 'out' && ' Out of stock'}
                                    {s === 'low' && ' Low'}
                                  </span>
                                  {isOwner ? (
                                    <button
                                      className="icon-btn icon-btn-dark"
                                      aria-label={`Remove ${variantLabel(v)}`}
                                      onClick={() => removeVariant(v)}
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  ) : (
                                    <span />
                                  )}
                                </li>
                              )
                            })}
                          </ul>
                        )}
                        {isOwner && <VariantForm product={p} onAdded={reload} />}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog?.kind === 'edit' ? 'Edit product' : 'New product'}
      >
        {dialog && (
          <ProductForm
            product={dialog.kind === 'edit' ? dialog.product : null}
            categories={categories}
            onSaved={(warning) => {
              setDialog(null)
              setActionError(warning ?? null)
              reload()
            }}
            onCancel={() => setDialog(null)}
          />
        )}
      </Dialog>

      <Dialog
        open={photoView !== null}
        onClose={() => setPhotoView(null)}
        title={photoView?.name ?? ''}
      >
        {photoView && (
          <img className="photo-large" src={photoView.url} alt={photoView.name} />
        )}
      </Dialog>
    </>
  )
}
