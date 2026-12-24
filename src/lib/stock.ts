import type { Variant } from './types'

export type StockStatus = 'out' | 'low' | 'ok'

export function stockStatus(
  v: Pick<Variant, 'stock_qty' | 'low_stock_threshold'>,
): StockStatus {
  if (v.stock_qty <= 0) return 'out'
  if (v.stock_qty <= v.low_stock_threshold) return 'low'
  return 'ok'
}

export function variantLabel(v: Pick<Variant, 'size' | 'colour'>) {
  const parts = [v.size, v.colour].filter(Boolean)
  return parts.length ? parts.join(' / ') : 'Standard'
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

function sizeRank(size: string | null) {
  if (!size) return 2000
  const idx = SIZE_ORDER.indexOf(size.toUpperCase())
  if (idx >= 0) return idx
  const n = parseFloat(size)
  if (!Number.isNaN(n)) return 100 + n
  return 1000
}

export function sortVariants(list: Variant[]) {
  return [...list].sort(
    (a, b) =>
      sizeRank(a.size) - sizeRank(b.size) ||
      (a.colour ?? '').localeCompare(b.colour ?? ''),
  )
}

// A short code for each size/colour, e.g. FMD-K4PX (used later for labels and scanning)
export function makeSku(productName: string) {
  const initials = productName
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z]/g, '').charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 3)
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `${initials || 'ITM'}-${rand}`
}
