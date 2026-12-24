import { useEffect, useMemo, useState } from 'react'
import {
  Banknote,
  ChevronDown,
  MessageCircle,
  Pencil,
  Plus,
  Search,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PageHeader } from '../components/PageHeader'
import { Dialog } from '../components/Dialog'
import { CustomerForm } from '../components/CustomerForm'
import { PaymentForm } from '../components/PaymentForm'
import { CustomerStatement } from '../components/CustomerStatement'
import { formatKES, formatWhen } from '../lib/format'
import { reminderText, whatsappLink } from '../lib/receipt'
import { SHOP_NAME } from '../brand'
import type { Customer } from '../lib/types'
import './customers.css'

interface CustomerRow extends Customer {
  balance: number
  total_spent: number
  sales_count: number
  last_purchase: string | null
}

interface BalanceRow {
  customer_id: string
  balance: number
  total_spent: number
  sales_count: number
  last_purchase: string | null
}

type DialogState =
  | { kind: 'new' }
  | { kind: 'edit'; customer: CustomerRow }
  | { kind: 'pay'; customer: CustomerRow }
  | null

export function Customers() {
  const [rows, setRows] = useState<CustomerRow[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [query, setQuery] = useState('')
  const [owingOnly, setOwingOnly] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('customers').select('id, name, phone').order('name'),
      supabase
        .from('customer_balances')
        .select('customer_id, balance, total_spent, sales_count, last_purchase'),
    ]).then(([cust, bal]) => {
      if (cancelled) return
      const failure = cust.error ?? bal.error
      if (failure) {
        setLoadError(failure.message)
        setStatus('error')
        return
      }
      const balances = new Map(
        ((bal.data ?? []) as unknown as BalanceRow[]).map((b) => [b.customer_id, b]),
      )
      setRows(
        ((cust.data ?? []) as unknown as Customer[]).map((c) => {
          const b = balances.get(c.id)
          return {
            ...c,
            balance: Number(b?.balance ?? 0),
            total_spent: Number(b?.total_spent ?? 0),
            sales_count: Number(b?.sales_count ?? 0),
            last_purchase: b?.last_purchase ?? null,
          }
        }),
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

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows.filter((c) => {
      if (owingOnly && c.balance <= 0.005) return false
      if (!q) return true
      return `${c.name} ${c.phone ?? ''}`.toLowerCase().includes(q)
    })
  }, [rows, query, owingOnly])

  const totalOwed = rows.reduce((s, c) => s + Math.max(0, c.balance), 0)
  const owingCount = rows.filter((c) => c.balance > 0.005).length

  function done(message: string) {
    setDialog(null)
    setNotice(message)
    reload()
  }

  const addButton = (
    <button className="btn" onClick={() => setDialog({ kind: 'new' })}>
      <Plus size={18} aria-hidden="true" />
      Add customer
    </button>
  )

  return (
    <>
      <PageHeader
        title="Customers"
        intro="Who buys from you, and who owes you."
        action={addButton}
      />

      {notice && (
        <p className="form-notice notice-top" role="status">
          {notice}
        </p>
      )}

      {status === 'loading' && <p className="muted">Loading customers…</p>}
      {status === 'error' && (
        <p className="form-error" role="alert">
          Could not load customers: {loadError}
        </p>
      )}

      {status === 'ready' && rows.length === 0 && (
        <section className="empty">
          <p className="empty-title">No customers yet</p>
          <p>
            Add a customer here, or add them while making a sale. Customers are
            needed for credit sales.
          </p>
          <button
            className="btn btn-small empty-action"
            onClick={() => setDialog({ kind: 'new' })}
          >
            Add your first customer
          </button>
        </section>
      )}

      {status === 'ready' && rows.length > 0 && (
        <>
          <div className="toolbar">
            <div className="search">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or phone"
                aria-label="Search customers"
              />
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={owingOnly}
                onChange={(e) => setOwingOnly(e.target.checked)}
              />
              Owing only
            </label>
          </div>

          <p className="summary">
            {rows.length} {rows.length === 1 ? 'customer' : 'customers'}.{' '}
            {owingCount === 0
              ? 'Nobody owes you anything.'
              : `${owingCount} ${owingCount === 1 ? 'owes' : 'owe'} ${formatKES(totalOwed)} in total.`}
          </p>

          {visible.length === 0 ? (
            <section className="empty">
              <p className="empty-title">Nothing matches</p>
              <p>Try a different search, or untick the filter.</p>
            </section>
          ) : (
            <div className="prod-list">
              {visible.map((c) => {
                const open = expanded === c.id
                const owes = c.balance > 0.005
                return (
                  <article key={c.id} className="prod">
                    <div className="prod-head">
                      <span className="avatar" aria-hidden="true">
                        {c.name.charAt(0).toUpperCase()}
                      </span>
                      <button
                        className="prod-toggle"
                        aria-expanded={open}
                        onClick={() => setExpanded(open ? null : c.id)}
                      >
                        <span className="prod-name">
                          <strong>{c.name}</strong>
                          {c.phone && <span>{c.phone}</span>}
                        </span>
                        <span className="prod-stock">
                          {owes ? (
                            <span className="owes">{formatKES(c.balance)} owed</span>
                          ) : c.sales_count > 0 ? (
                            <span className="muted">Settled</span>
                          ) : (
                            <span className="muted">No purchases yet</span>
                          )}
                        </span>
                        <span className="prod-price">
                          {formatKES(c.total_spent)}
                          <small>
                            {c.last_purchase
                              ? `last bought ${formatWhen(c.last_purchase)}`
                              : 'total spent'}
                          </small>
                        </span>
                        <ChevronDown className="chev" size={18} aria-hidden="true" />
                      </button>
                      <button
                        className="icon-btn icon-btn-dark"
                        aria-label={`Edit ${c.name}`}
                        onClick={() => setDialog({ kind: 'edit', customer: c })}
                      >
                        <Pencil size={17} />
                      </button>
                    </div>

                    {open && (
                      <div className="variants">
                        {owes && (
                          <div className="customer-actions">
                            <button
                              className="btn btn-small"
                              onClick={() => setDialog({ kind: 'pay', customer: c })}
                            >
                              <Banknote size={17} aria-hidden="true" />
                              Record payment
                            </button>
                            <a
                              className="btn btn-ghost btn-small"
                              href={whatsappLink(
                                c.phone,
                                reminderText(SHOP_NAME, c.name, c.balance),
                              )}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle size={17} aria-hidden="true" />
                              Remind on WhatsApp
                            </a>
                          </div>
                        )}
                        <CustomerStatement customerId={c.id} refreshKey={reloadKey} />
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
        open={dialog?.kind === 'new' || dialog?.kind === 'edit'}
        onClose={() => setDialog(null)}
        title={dialog?.kind === 'edit' ? 'Edit customer' : 'New customer'}
      >
        {(dialog?.kind === 'new' || dialog?.kind === 'edit') && (
          <CustomerForm
            customer={dialog.kind === 'edit' ? dialog.customer : null}
            onSaved={done}
            onCancel={() => setDialog(null)}
          />
        )}
      </Dialog>

      <Dialog
        open={dialog?.kind === 'pay'}
        onClose={() => setDialog(null)}
        title="Record payment"
      >
        {dialog?.kind === 'pay' && (
          <PaymentForm
            customerId={dialog.customer.id}
            customerName={dialog.customer.name}
            balance={dialog.customer.balance}
            onSaved={done}
            onCancel={() => setDialog(null)}
          />
        )}
      </Dialog>
    </>
  )
}
