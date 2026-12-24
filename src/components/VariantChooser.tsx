import { stockStatus, variantLabel } from '../lib/stock'
import type { Product, Variant } from '../lib/types'

// Lists a product's sizes and colours so the attendant can pick one
export function VariantChooser({
  product,
  inCart,
  onPick,
}: {
  product: Product
  inCart: (variantId: string) => number
  onPick: (variant: Variant) => void
}) {
  return (
    <ul className="chooser">
      {product.variants.map((v) => {
        const left = v.stock_qty - inCart(v.id)
        const s = stockStatus(v)
        return (
          <li key={v.id}>
            <span className="variant-label">{variantLabel(v)}</span>
            <span className={`stock stock-${s}`}>
              {left > 0
                ? `${left} left`
                : v.stock_qty > 0
                  ? 'All in cart'
                  : 'Out of stock'}
            </span>
            <button
              className="btn btn-small"
              disabled={left <= 0}
              onClick={() => onPick(v)}
            >
              Add
            </button>
          </li>
        )
      })}
    </ul>
  )
}
