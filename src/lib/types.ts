export interface Variant {
  id: string
  product_id: string
  size: string | null
  colour: string | null
  sku: string | null
  stock_qty: number
  low_stock_threshold: number
  active: boolean
}

export interface Product {
  id: string
  name: string
  category: string | null
  image_url: string | null
  buying_price: number
  selling_price: number
  active: boolean
  variants: Variant[]
}

export type MovementType = 'stock_in' | 'sale' | 'return' | 'adjustment'

export interface Movement {
  id: string
  variant_id: string
  type: MovementType
  quantity: number
  unit_cost: number | null
  note: string | null
  created_by: string | null
  created_at: string
  variants: {
    size: string | null
    colour: string | null
    sku: string | null
    products: { name: string } | null
  } | null
}

export interface Customer {
  id: string
  name: string
  phone: string | null
}
