import { formatKES } from '../lib/format'
import { parseDay } from '../lib/ranges'

export interface ChartDay {
  day: string
  revenue: number
}

// Simple bar chart of sales per day
export function SalesChart({ days }: { days: ChartDay[] }) {
  const max = Math.max(...days.map((d) => d.revenue), 0)
  const compact = days.length <= 7
  const labelFormat = new Intl.DateTimeFormat(
    'en-KE',
    compact ? { weekday: 'short', day: 'numeric' } : { day: 'numeric', month: 'short' },
  )
  const step = Math.ceil(days.length / 7)
  const nice = (day: string) => {
    const d = parseDay(day)
    return d ? labelFormat.format(d) : day
  }

  return (
    <figure className="chart">
      <figcaption className="chart-peak">
        {max > 0 ? `Best day: ${formatKES(max)}` : 'No sales in this period'}
      </figcaption>
      <div className="chart-bars" role="img" aria-label="Sales for each day">
        {days.map((d) => (
          <div className="chart-col" key={d.day} title={`${nice(d.day)}: ${formatKES(d.revenue)}`}>
            <div className="chart-track">
              <div
                className="chart-bar"
                style={{ height: max > 0 ? `${(d.revenue / max) * 100}%` : '0%' }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="chart-axis" aria-hidden="true">
        {days.map((d, i) => (
          <span key={d.day}>{i % step === 0 ? nice(d.day) : ''}</span>
        ))}
      </div>
    </figure>
  )
}
