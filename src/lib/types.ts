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
