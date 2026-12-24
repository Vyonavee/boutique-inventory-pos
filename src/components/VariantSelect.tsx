import { variantLabel } from '../lib/stock'
import type { Product } from '../lib/types'

// One dropdown listing every size/colour, grouped under its product
export function VariantSelect({
  id,
  products,
  value,
  onChange,
}: {
  id?: string
  products: Product[]
  value: string
  onChange: (variantId: string) => void
}) {
  return (
    <select
      id={id}
      className="select select-full"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">Choose an item</option>
      {products
        .filter((p) => p.variants.length > 0)
        .map((p) => (
          <optgroup key={p.id} label={p.name}>
            {p.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {variantLabel(v)} ({v.stock_qty} in stock)
              </option>
            ))}
          </optgroup>
        ))}
    </select>
  )
}
