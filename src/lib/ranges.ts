export type RangeKey =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'month'
  | 'lastMonth'
  | 'custom'

// "to" is the first moment AFTER the period, so the period is from <= time < to
export interface DateRange {
  key: RangeKey
  from: Date
  to: Date
}

export const PRESETS: { key: Exclude<RangeKey, 'custom'>; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'Last 7 days' },
  { key: 'month', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
]

function day(d: Date, offset = 0) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset)
}

export function presetRange(
  key: Exclude<RangeKey, 'custom'>,
  now: Date = new Date(),
): DateRange {
  const today = day(now)
  switch (key) {
    case 'today':
      return { key, from: today, to: day(now, 1) }
    case 'yesterday':
      return { key, from: day(now, -1), to: today }
    case 'week':
      return { key, from: day(now, -6), to: day(now, 1) }
    case 'month':
      return {
        key,
        from: new Date(now.getFullYear(), now.getMonth(), 1),
        to: day(now, 1),
      }
    case 'lastMonth':
      return {
        key,
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 1),
      }
  }
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

// A date as YYYY-MM-DD, the format date inputs and the database use
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDay(value: string): Date | null {
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

// The inclusive dates "from" and "to" the person picked
export function customRange(fromValue: string, toValue: string): DateRange | null {
  const from = parseDay(fromValue)
  const to = parseDay(toValue)
  if (!from || !to || to < from) return null
  return { key: 'custom', from, to: day(to, 1) }
}

// Every date in the period as YYYY-MM-DD (capped at a year)
export function dayList(range: DateRange): string[] {
  const out: string[] = []
  for (
    let d = range.from;
    d < range.to && out.length < 366;
    d = day(d, 1)
  ) {
    out.push(dayKey(d))
  }
  return out
}
