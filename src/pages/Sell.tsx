import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Minus, Plus, Search, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PageHeader } from '../components/PageHeader'
import { Dialog } from '../components/Dialog'
import { VariantChooser } from '../components/VariantChooser'
import { CustomerPicker } from '../components/CustomerPicker'
import { formatKES } from '../lib/format'
import { sortVariants, variantLabel } from '../lib/stock'
import { METHOD_LABEL, receiptText, whatsappLink } from '../lib/receipt'
import type { PayMethod, Receipt } from '../lib/receipt'
import { SHOP_NAME } from '../brand'
import type { Customer, Product, Variant } from '../lib/types'
import './sell.css'

const SELECT =
  'id, name, category, image_url, buying_price, selling_price, active, ' +
  'variants(id, product_id, size, colour, sku, stock_qty, low_stock_threshold, active)'

interface CartLine {
  variantId: string
  name: string
  label: string
  price: number
  qty: number
  stock: number
}

const METHODS: PayMethod[] = ['cash', 'mpesa', 'credit']

export function Sell() {
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [chooser, setChooser] = useState<Product | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const [cart, setCart] = useState<CartLine[]>([])
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState<PayMethod>('cash')
  const [received, setReceived] = useState('')
  const [mpesaCode, setMpesaCode] = useState('')
  const [paidNow, setPaidNow] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [completed, setCompleted] = useState<Receipt | null>(null)
  const cartRef = useRef<HTMLElement>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('products').select(SELECT).eq('active', true).order('name'),
      supabase.from('customers').select('id, name, phone').order('name'),
    ]).then(([prod, cust]) => {
      if (cancelled) return
      const failure = prod.error ?? cust.error
      if (failure) {
        setLoadError(failure.message)
        setStatus('error')
        return
      }
      const rows = (prod.data ?? []) as unknown as Product[]
      setProducts(
        rows
          .map((p) => ({
            ...p,
            variants: sortVariants(p.variants.filter((v) => v.active)),
          }))
          .filter((p) => p.variants.length > 0),
      )
      setCustomers((cust.data ?? []) as unknown as Customer[])
      setStatus('ready')
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const categories = useMemo(
    () =>
      [...new Set(products.map((p) => p.category).filter((c): c is string => !!c))].sort(),
    [products],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (category && p.category !== category) return false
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
  }, [products, query, category])

  const qtyInCart = (variantId: string) =>
    cart.find((l) => l.variantId === variantId)?.qty ?? 0

  const subtotal = cart.reduce((s, l) => s + l.price * l.qty, 0)
  const itemCount = cart.reduce((s, l) => s + l.qty, 0)
  const discountNum = Math.max(0, Number(discount) || 0)
  const total = Math.max(0, subtotal - discountNum)
  const receivedNum = Number(received) || 0
  const paidNowNum = Math.max(0, Number(paidNow) || 0)

  function addToCart(product: Product, variant: Variant) {
    setFlash(null)
    setCart((current) => {
      const existing = current.find((l) => l.variantId === variant.id)
      if (existing) {
        if (existing.qty >= variant.stock_qty) return current
        return current.map((l) =>
          l.variantId === variant.id ? { ...l, qty: l.qty + 1 } : l,
        )
      }
      return [
        ...current,
        {
          variantId: variant.id,
          name: product.name,
          label: variantLabel(variant),
          price: product.selling_price,
          qty: 1,
          stock: variant.stock_qty,
        },
      ]
    })
  }

  function pickProduct(product: Product) {
    const available = product.variants.filter(
      (v) => v.stock_qty - qtyInCart(v.id) > 0,
    )
    if (available.length === 0) {
      setFlash(`Every piece of ${product.name} in stock is already in the cart.`)
      return
    }
    if (product.variants.length === 1) {
      addToCart(product, available[0])
      return
    }
    setChooser(product)
  }

  function changeQty(variantId: string, delta: number) {
    setCart((current) =>
      current
        .map((l) =>
          l.variantId === variantId
            ? { ...l, qty: Math.min(l.stock, l.qty + delta) }
            : l,
        )
        .filter((l) => l.qty > 0),
    )
  }

  function resetSale() {
    setCart([])
    setDiscount('')
    setMethod('cash')
    setReceived('')
    setMpesaCode('')
    setPaidNow('')
    setCustomerId('')
    setError(null)
  }

  async function complete() {
    setError(null)
    if (cart.length === 0) return
    if (discountNum > subtotal) {
      setError('The discount is bigger than the total of the items.')
      return
    }
    if (method === 'credit' && !customerId) {
      setError('Choose or add a customer for a credit sale.')
      return
    }
    const paid = method === 'credit' ? paidNowNum : total
    if (paid > total) {
      setError('The amount paid now is more than the total.')
      return
    }

    setBusy(true)
    const { data, error: rpcError } = await supabase.rpc('create_sale', {
      p_customer_id: customerId || null,
      p_payment_method: method,
      p_discount: discountNum,
      p_amount_paid: paid,
      p_mpesa_code: method === 'mpesa' ? mpesaCode.trim().toUpperCase() : null,
      p_items: cart.map((l) => ({ variant_id: l.variantId, quantity: l.qty })),
    })
    setBusy(false)
    if (rpcError || !data) {
      setError(rpcError?.message ?? 'Could not complete the sale. Try again.')
      return
    }

    const customer = customers.find((c) => c.id === customerId)
    setCompleted({
      id: String(data),
      when: new Date(),
      lines: cart.map((l) => ({
        name: l.name,
        label: l.label,
        qty: l.qty,
        price: l.price,
      })),
      subtotal,
      discount: discountNum,
      total,
      method,
      paid,
      customerName: customer?.name ?? null,
      customerPhone: customer?.phone ?? null,
    })
    resetSale()
    setReloadKey((k) => k + 1)
  }

  return (
    <>
      <PageHeader
        title="Sell"
        intro="Pick items, take payment, and the stock updates itself."
      />

      {status === 'loading' && <p className="muted">Loading the shop…</p>}
      {status === 'error' && (
        <p className="form-error" role="alert">
          Could not load the shop: {loadError}
        </p>
      )}

      {status === 'ready' && products.length === 0 && (
        <section className="empty">
          <p className="empty-title">Nothing to sell yet</p>
          <p>Products with sizes or colours and some stock will appear here.</p>
        </section>
      )}

      {status === 'ready' && products.length > 0 && (
        <div className="sell">
          <section className="picker" aria-label="Products">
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
            </div>

            {categories.length > 0 && (
              <div className="chips" role="group" aria-label="Categories">
                <button
                  className={category === '' ? 'chip chip-on' : 'chip'}
                  aria-pressed={category === ''}
                  onClick={() => setCategory('')}
                >
                  All
                </button>
                {categories.map((c) => (
                  <button
                    key={c}
                    className={category === c ? 'chip chip-on' : 'chip'}
                    aria-pressed={category === c}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}

            {flash && (
              <p className="hint" role="status">
                {flash}
              </p>
            )}

            {visible.length === 0 ? (
              <section className="empty">
                <p className="empty-title">Nothing matches</p>
                <p>Try a different search or category.</p>
              </section>
            ) : (
              <div className="tiles">
                {visible.map((p) => {
                  const total_ = p.variants.reduce((s, v) => s + v.stock_qty, 0)
                  const soldOut = total_ <= 0
                  return (
                    <button
                      key={p.id}
                      className="tile"
                      disabled={soldOut}
                      onClick={() => pickProduct(p)}
                    >
                      <span className="tile-photo">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" loading="lazy" />
                        ) : (
                          <span className="tile-initial">
                            {p.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                        {soldOut && <span className="tile-badge">Sold out</span>}
                      </span>
                      <span className="tile-name">{p.name}</span>
                      <span className="tile-price">{formatKES(p.selling_price)}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          <aside className="cart" ref={cartRef} aria-label="Current sale">
            {completed ? (
              <div className="done">
                <CheckCircle2 size={36} aria-hidden="true" />
                <h2>Sale complete</h2>
                <p className="done-total">{formatKES(completed.total)}</p>
                <p className="muted">
                  {METHOD_LABEL[completed.method]}
                  {completed.customerName && `, ${completed.customerName}`}
                </p>
                {completed.method === 'credit' && (
                  <p className="hint">
                    Balance owing: {formatKES(completed.total - completed.paid)}
                  </p>
                )}
                <a
                  className="btn btn-block"
                  href={whatsappLink(
                    completed.customerPhone,
                    receiptText(SHOP_NAME, completed),
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  Send receipt on WhatsApp
                </a>
                <button
                  className="btn btn-ghost btn-block"
                  onClick={() => setCompleted(null)}
                >
                  New sale
                </button>
              </div>
            ) : (
              <>
                <div className="cart-head">
                  <h2>Current sale</h2>
                  {cart.length > 0 && (
                    <button className="link-btn" onClick={resetSale}>
                      Clear
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <p className="muted cart-empty">
                    Tap a product to add it to the sale.
                  </p>
                ) : (
                  <ul className="cart-lines">
                    {cart.map((l) => (
                      <li key={l.variantId}>
                        <div className="cart-item">
                          <strong>{l.name}</strong>
                          <small>{l.label}</small>
                        </div>
                        <div className="stepper">
                          <button
                            onClick={() => changeQty(l.variantId, -1)}
                            aria-label={`One less ${l.name}, ${l.label}`}
                          >
                            <Minus size={14} />
                          </button>
                          <span aria-live="polite">{l.qty}</span>
                          <button
                            onClick={() => changeQty(l.variantId, 1)}
                            disabled={l.qty >= l.stock}
                            aria-label={`One more ${l.name}, ${l.label}`}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <span className="cart-line-total">
                          {formatKES(l.price * l.qty)}
                        </span>
                        <button
                          className="icon-btn icon-btn-dark"
                          onClick={() => changeQty(l.variantId, -l.qty)}
                          aria-label={`Remove ${l.name}, ${l.label}`}
                        >
                          <X size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {cart.length > 0 && (
                  <>
                    <div className="field">
                      <label htmlFor="s-discount">Discount (KES)</label>
                      <input
                        id="s-discount"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="1"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        placeholder="0"
                      />
                    </div>

                    <div className="totals">
                      <div>
                        <span>Items ({itemCount})</span>
                        <span>{formatKES(subtotal)}</span>
                      </div>
                      {discountNum > 0 && (
                        <div>
                          <span>Discount</span>
                          <span>{'\u2212'}{formatKES(Math.min(discountNum, subtotal))}</span>
                        </div>
                      )}
                      <div className="totals-final">
                        <span>Total</span>
                        <span>{formatKES(total)}</span>
                      </div>
                    </div>

                    <div className="pay-label" id="pay-label">
                      Payment
                    </div>
                    <div className="methods" role="radiogroup" aria-labelledby="pay-label">
                      {METHODS.map((m) => (
                        <button
                          key={m}
                          role="radio"
                          aria-checked={method === m}
                          className={method === m ? 'method method-on' : 'method'}
                          onClick={() => setMethod(m)}
                        >
                          {METHOD_LABEL[m]}
                        </button>
                      ))}
                    </div>

                    {method === 'cash' && (
                      <div className="field">
                        <label htmlFor="s-received">Cash received (optional)</label>
                        <input
                          id="s-received"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          value={received}
                          onChange={(e) => setReceived(e.target.value)}
                        />
                        {received !== '' && (
                          <p className={receivedNum >= total ? 'change' : 'change short'}>
                            {receivedNum >= total
                              ? `Change to give: ${formatKES(receivedNum - total)}`
                              : `Still short by ${formatKES(total - receivedNum)}`}
                          </p>
                        )}
                      </div>
                    )}

                    {method === 'mpesa' && (
                      <div className="field">
                        <label htmlFor="s-mpesa">M-Pesa code (optional)</label>
                        <input
                          id="s-mpesa"
                          value={mpesaCode}
                          onChange={(e) => setMpesaCode(e.target.value)}
                          placeholder="e.g. SLK4X2P9QA"
                          autoCapitalize="characters"
                          autoComplete="off"
                        />
                      </div>
                    )}

                    {method === 'credit' && (
                      <div className="field">
                        <label htmlFor="s-paidnow">Paid now (KES)</label>
                        <input
                          id="s-paidnow"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          value={paidNow}
                          onChange={(e) => setPaidNow(e.target.value)}
                          placeholder="0"
                        />
                        <p className="change">
                          Balance owing: {formatKES(Math.max(0, total - paidNowNum))}
                        </p>
                      </div>
                    )}

                    <div className="field">
                      <span className="field-title">
                        Customer{method === 'credit' ? ' (required)' : ' (optional)'}
                      </span>
                      <CustomerPicker
                        customers={customers}
                        value={customerId}
                        onChange={setCustomerId}
                        onAdded={(c) => {
                          setCustomers((list) =>
                            [...list, c].sort((a, b) => a.name.localeCompare(b.name)),
                          )
                          setCustomerId(c.id)
                        }}
                      />
                    </div>

                    {error && (
                      <p className="form-error" role="alert">
                        {error}
                      </p>
                    )}

                    <button
                      className="btn btn-block"
                      onClick={complete}
                      disabled={busy}
                    >
                      {busy ? 'Completing…' : `Complete sale, ${formatKES(total)}`}
                    </button>
                  </>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {cart.length > 0 && !completed && (
        <div className="cart-bar">
          <span>
            {itemCount} {itemCount === 1 ? 'item' : 'items'}, {formatKES(total)}
          </span>
          <button
            className="btn btn-small"
            onClick={() =>
              cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }
          >
            View sale
          </button>
        </div>
      )}

      <Dialog
        open={chooser !== null}
        onClose={() => setChooser(null)}
        title={chooser?.name ?? ''}
      >
        {chooser && (
          <>
            <p className="muted chooser-price">{formatKES(chooser.selling_price)} each</p>
            <VariantChooser
              product={chooser}
              inCart={qtyInCart}
              onPick={(v) => {
                addToCart(chooser, v)
                setChooser(null)
              }}
            />
          </>
        )}
      </Dialog>
    </>
  )
}
