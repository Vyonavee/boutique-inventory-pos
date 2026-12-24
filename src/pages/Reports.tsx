import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PageHeader } from '../components/PageHeader'
import { SalesChart } from '../components/SalesChart'
import { formatKES } from '../lib/format'
import { variantLabel } from '../lib/stock'
import {
  PRESETS,
  customRange,
  dayKey,
  dayList,
  presetRange,
} from '../lib/ranges'
import type { DateRange } from '../lib/ranges'
import './reports.css'

interface Report {
  summary: {
    sales_count: number
    revenue: number
    discounts: number
    cash: number
    mpesa: number
    credit_sales: number
    credit_given: number
  }
  cost: number
  items_sold: number
  repayments: { total: number; cash: number; mpesa: number }
  daily: { day: string; revenue: number; sales: number }[]
  top_products: { name: string; pieces: number; revenue: number }[]
  top_colours: { colour: string; pieces: number }[]
}

interface LoadedReport {
  fromMs: number
  toMs: number
  data: Report | null
  error: string | null
}

interface LowItem {
  id: string
  name: string
  label: string
  qty: number
  threshold: number
}

interface VariantRow {
  id: string
  size: string | null
  colour: string | null
  stock_qty: number
  low_stock_threshold: number
  products: { name: string; active: boolean } | null
}

export function Reports() {
  const [range, setRange] = useState<DateRange>(() => presetRange('today'))
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [loaded, setLoaded] = useState<LoadedReport | null>(null)

  const [low, setLow] = useState<LowItem[] | null>(null)
  const [owed, setOwed] = useState<{ total: number; count: number } | null>(null)

  const fromMs = range.from.getTime()
  const toMs = range.to.getTime()

  useEffect(() => {
    let cancelled = false
    supabase
      .rpc('sales_report', {
        p_from: new Date(fromMs).toISOString(),
        p_to: new Date(toMs).toISOString(),
      })
      .then(({ data, error }) => {
        if (cancelled) return
        setLoaded({
          fromMs,
          toMs,
          data: error ? null : (data as unknown as Report),
          error: error ? error.message : null,
        })
      })
    return () => {
      cancelled = true
    }
  }, [fromMs, toMs])

  // Stock levels and credit owed are "right now", not tied to the period
  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase
        .from('variants')
        .select(
          'id, size, colour, stock_qty, low_stock_threshold, products(name, active)',
        )
        .eq('active', true),
      supabase.from('customer_balances').select('balance'),
    ]).then(([variants, balances]) => {
      if (cancelled) return
      if (!variants.error) {
        const rows = (variants.data ?? []) as unknown as VariantRow[]
        setLow(
          rows
            .filter(
              (v) => v.products?.active && v.stock_qty <= v.low_stock_threshold,
            )
            .map((v) => ({
              id: v.id,
              name: v.products?.name ?? '',
              label: variantLabel(v),
              qty: v.stock_qty,
              threshold: v.low_stock_threshold,
            }))
            .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name)),
        )
      }
      if (!balances.error) {
        const owing = ((balances.data ?? []) as unknown as { balance: number }[])
          .map((b) => Number(b.balance))
          .filter((b) => b > 0.005)
        setOwed({ total: owing.reduce((s, b) => s + b, 0), count: owing.length })
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const current = loaded && loaded.fromMs === fromMs && loaded.toMs === toMs ? loaded : null
  const report = current?.data ?? null

  const days = useMemo(() => {
    const byDay = new Map((report?.daily ?? []).map((d) => [d.day, Number(d.revenue)]))
    return dayList(range).map((day) => ({ day, revenue: byDay.get(day) ?? 0 }))
  }, [report, range])

  function choose(key: (typeof PRESETS)[number]['key']) {
    setRange(presetRange(key))
  }

  function chooseCustom() {
    const today = dayKey(new Date())
    const from = customFrom || today
    const to = customTo || today
    setCustomFrom(from)
    setCustomTo(to)
    const r = customRange(from, to)
    if (r) setRange(r)
  }

  function changeDates(from: string, to: string) {
    setCustomFrom(from)
    setCustomTo(to)
    const r = customRange(from, to)
    if (r) setRange(r)
  }

  const s = report?.summary
  const revenue = Number(s?.revenue ?? 0)
  const profit = revenue - Number(report?.cost ?? 0)
  const salesCount = Number(s?.sales_count ?? 0)
  const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0
  const splitTotal =
    Number(s?.cash ?? 0) + Number(s?.mpesa ?? 0) + Number(s?.credit_sales ?? 0)
  const pct = (v: number) => (splitTotal > 0 ? (v / splitTotal) * 100 : 0)
  const maxPieces = Math.max(...(report?.top_colours ?? []).map((c) => Number(c.pieces)), 1)

  return (
    <>
      <PageHeader
        title="Reports"
        intro="How the shop is really doing: sales, profit, best sellers and what needs restocking."
      />

      <div className="chips range-chips" role="group" aria-label="Period">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            className={range.key === p.key ? 'chip chip-on' : 'chip'}
            aria-pressed={range.key === p.key}
            onClick={() => choose(p.key)}
          >
            {p.label}
          </button>
        ))}
        <button
          className={range.key === 'custom' ? 'chip chip-on' : 'chip'}
          aria-pressed={range.key === 'custom'}
          onClick={chooseCustom}
        >
          Pick dates
        </button>
      </div>

      {range.key === 'custom' && (
        <div className="date-row">
          <label className="line-field">
            <span>From</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => changeDates(e.target.value, customTo)}
            />
          </label>
          <label className="line-field">
            <span>To</span>
            <input
              type="date"
              value={customTo}
              min={customFrom}
              onChange={(e) => changeDates(customFrom, e.target.value)}
            />
          </label>
        </div>
      )}

      {!current && <p className="muted">Adding up the sales…</p>}

      {current?.error && (
        <p className="form-error" role="alert">
          Could not load the report: {current.error}
        </p>
      )}

      {report && salesCount === 0 && (
        <section className="empty">
          <p className="empty-title">No sales in this period</p>
          <p>Pick another period above, or make a sale on the Sell screen.</p>
        </section>
      )}

      {report && salesCount > 0 && s && (
        <>
          <section className="stats" aria-label="Summary">
            <div className="stat stat-main">
              <span className="stat-label">Sales</span>
              <span className="stat-value">{formatKES(revenue)}</span>
              <span className="stat-sub">
                {salesCount} {salesCount === 1 ? 'sale' : 'sales'}
                {Number(s.discounts) > 0 &&
                  `, after ${formatKES(Number(s.discounts))} in discounts`}
              </span>
            </div>
            <div className="stat">
              <span className="stat-label">Profit</span>
              <span className="stat-value">{formatKES(profit)}</span>
              <span className="stat-sub">{margin}% of sales</span>
            </div>
            <div className="stat">
              <span className="stat-label">Pieces sold</span>
              <span className="stat-value">{Number(report.items_sold)}</span>
              <span className="stat-sub">
                {formatKES(Math.round(revenue / salesCount))} average sale
              </span>
            </div>
          </section>

          {days.length > 1 && (
            <section className="report-block">
              <h2>Sales each day</h2>
              <SalesChart days={days} />
            </section>
          )}

          <section className="report-block">
            <h2>How customers paid</h2>
            <div className="split">
              {[
                { label: 'Cash', value: Number(s.cash) },
                { label: 'M-Pesa', value: Number(s.mpesa) },
                { label: 'Credit', value: Number(s.credit_sales) },
              ].map((row) => (
                <div className="split-row" key={row.label}>
                  <span>{row.label}</span>
                  <span className="split-bar" aria-hidden="true">
                    <i style={{ width: `${pct(row.value)}%` }} />
                  </span>
                  <span className="split-value">{formatKES(row.value)}</span>
                </div>
              ))}
            </div>
            <p className="report-note">
              {Number(s.credit_given) > 0
                ? `${formatKES(Number(s.credit_given))} of the credit sales is still unpaid. `
                : ''}
              {Number(report.repayments.total) > 0
                ? `Repayments received in this period: ${formatKES(Number(report.repayments.total))} (cash ${formatKES(Number(report.repayments.cash))}, M-Pesa ${formatKES(Number(report.repayments.mpesa))}).`
                : 'No credit repayments were received in this period.'}
            </p>
          </section>

          <div className="report-columns">
            <section className="report-block">
              <h2>Best sellers</h2>
              <ol className="rank">
                {report.top_products.map((p, i) => (
                  <li key={p.name}>
                    <span className="rank-no">{i + 1}</span>
                    <span className="rank-name">{p.name}</span>
                    <span className="rank-detail">
                      {Number(p.pieces)} {Number(p.pieces) === 1 ? 'piece' : 'pieces'}
                      <small>{formatKES(Number(p.revenue))}</small>
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            {report.top_colours.length > 0 && (
              <section className="report-block">
                <h2>Colours that sell</h2>
                <div className="split">
                  {report.top_colours.map((c) => (
                    <div className="split-row" key={c.colour}>
                      <span>{c.colour}</span>
                      <span className="split-bar" aria-hidden="true">
                        <i style={{ width: `${(Number(c.pieces) / maxPieces) * 100}%` }} />
                      </span>
                      <span className="split-value">{Number(c.pieces)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <p className="report-note footnote">
            Profit is sales minus what the sold pieces cost you. It does not include rent,
            salaries or other expenses.
          </p>
        </>
      )}

      <section className="report-block">
        <h2>Needs restocking</h2>
        {low === null ? (
          <p className="muted">Checking stock…</p>
        ) : low.length === 0 ? (
          <p className="muted">Everything is above its low-stock level.</p>
        ) : (
          <>
            <ul className="low-list">
              {low.slice(0, 12).map((l) => (
                <li key={l.id}>
                  <span className="low-name">
                    <strong>{l.name}</strong>
                    <small>{l.label}</small>
                  </span>
                  <span className={l.qty <= 0 ? 'stock stock-out' : 'stock stock-low'}>
                    {l.qty <= 0 ? 'Out of stock' : `${l.qty} left`}
                  </span>
                </li>
              ))}
            </ul>
            {low.length > 12 && (
              <p className="report-note">and {low.length - 12} more.</p>
            )}
            <Link className="btn btn-ghost btn-small restock-link" to="/stock">
              Record a delivery
            </Link>
          </>
        )}
      </section>

      {owed && owed.count > 0 && (
        <section className="report-block">
          <h2>Owed to you</h2>
          <p className="owed-line">
            <span className="owes">{formatKES(owed.total)}</span> from {owed.count}{' '}
            {owed.count === 1 ? 'customer' : 'customers'} on credit.
          </p>
          <Link className="btn btn-ghost btn-small restock-link" to="/customers">
            See who owes what
          </Link>
        </section>
      )}
    </>
  )
}
