import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { PageHeader } from '../components/PageHeader'

function greeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function Dashboard() {
  const { profile, session } = useAuth()
  const [hour] = useState(() => new Date().getHours())
  const first = (profile?.full_name || session?.user.email || '').split(/[ @]/)[0]
  const isOwner = profile?.role === 'owner'
  const title = first ? `${greeting(hour)}, ${first}` : greeting(hour)

  if (!isOwner) {
    return (
      <>
        <PageHeader
          title={title}
          intro="Open the till when a customer is ready to buy."
        />
        <ol className="steps">
          <li>
            <Link className="step-link" to="/sales">
              <div>
                <strong>Make a sale</strong>
                <span>Pick the item, choose how the customer pays, done.</span>
              </div>
            </Link>
          </li>
        </ol>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={title}
        intro="Let's get the shop ready for its first sale."
      />
      <ol className="steps">
        <li>
          <Link className="step-link" to="/products">
            <div>
              <strong>Add your products</strong>
              <span>Name each piece, set its prices, then add its sizes and colours.</span>
            </div>
          </Link>
        </li>
        <li>
          <Link className="step-link" to="/stock">
            <div>
              <strong>Receive stock</strong>
              <span>Record how many of each size and colour you have.</span>
            </div>
          </Link>
        </li>
        <li>
          <Link className="step-link" to="/sales">
            <div>
              <strong>Make a sale</strong>
              <span>Ring up a sale and watch the stock count drop.</span>
            </div>
          </Link>
        </li>
      </ol>
    </>
  )
}
