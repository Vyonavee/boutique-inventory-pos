import type { Product } from './types'

// What to ask the database for when loading products.
// product_costs only returns a row to owners, so attendants get no cost at all.
export const PRODUCT_SELECT =
  'id, name, category, image_url, selling_price, active, product_costs(buying_price), ' +
  'variants(id, product_id, size, colour, sku, stock_qty, low_stock_threshold, active)'

interface CostRow {
  buying_price: number
}

type RawProduct = Omit<Product, 'buying_price'> & {
  product_costs: CostRow | CostRow[] | null
}

// Turns the database answer into Product objects with a plain buying_price
// (0 when the person is not allowed to see costs)
export function normalizeProducts(data: unknown): Product[] {
  return ((data ?? []) as RawProduct[]).map(({ product_costs, ...rest }) => {
    const cost = Array.isArray(product_costs) ? product_costs[0] : product_costs
    return { ...rest, buying_price: Number(cost?.buying_price ?? 0) }
  })
}
