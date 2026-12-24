import { formatKES, formatWhen } from './format'

export type PayMethod = 'cash' | 'mpesa' | 'credit'

export const METHOD_LABEL: Record<PayMethod, string> = {
  cash: 'Cash',
  mpesa: 'M-Pesa',
  credit: 'Credit',
}

export interface ReceiptLine {
  name: string
  label: string
  qty: number
  price: number
}

export interface Receipt {
  id: string
  when: Date
  lines: ReceiptLine[]
  subtotal: number
  discount: number
  total: number
  method: PayMethod
  paid: number
  customerName: string | null
  customerPhone: string | null
}

export function receiptText(shop: string, r: Receipt) {
  const out: string[] = [shop, 'Receipt', formatWhen(r.when.toISOString()), '']
  for (const l of r.lines) {
    out.push(`${l.qty} x ${l.name} (${l.label}): ${formatKES(l.price * l.qty)}`)
  }
  out.push('')
  if (r.discount > 0) out.push(`Discount: ${formatKES(r.discount)}`)
  out.push(`Total: ${formatKES(r.total)}`)
  out.push(`Paid by: ${METHOD_LABEL[r.method]}`)
  if (r.method === 'credit') {
    out.push(`Paid now: ${formatKES(r.paid)}`)
    out.push(`Balance owing: ${formatKES(r.total - r.paid)}`)
  }
  out.push('', 'Thank you for shopping with us!')
  return out.join('\n')
}

// Turns 0712 345 678 or +254 712 345 678 into 254712345678
function toIntlNumber(phone: string) {
  const d = phone.replace(/\D/g, '')
  if (d.startsWith('254')) return d
  if (d.startsWith('0')) return `254${d.slice(1)}`
  if (d.length === 9) return `254${d}`
  return d
}

export function whatsappLink(phone: string | null, text: string) {
  const to = phone ? toIntlNumber(phone) : ''
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}

export function reminderText(shop: string, name: string, balance: number) {
  return (
    `Hello ${name}, this is a friendly reminder from ${shop}. ` +
    `Your balance with us is ${formatKES(balance)}. ` +
    `Please let us know when you can pay. Thank you!`
  )
}
