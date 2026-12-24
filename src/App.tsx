import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { ComingSoon } from './pages/ComingSoon'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route
            path="sales"
            element={
              <ComingSoon
                title="Sell"
                intro="Ring up a sale at the till."
                note="Search for an item, pick the size and colour, and take payment."
              />
            }
          />
          <Route
            path="products"
            element={
              <ComingSoon
                title="Products"
                intro="Everything the shop sells, with its sizes and colours."
                note="Add products, their prices and their variants here."
              />
            }
          />
          <Route
            path="customers"
            element={
              <ComingSoon
                title="Customers"
                intro="Who buys from you, and who owes you."
                note="Keep customer details and credit balances here."
              />
            }
          />

          <Route element={<RequireAuth role="owner" />}>
            <Route
              path="stock"
              element={
                <ComingSoon
                  title="Stock in"
                  intro="Record new stock as it arrives."
                  note="Log deliveries and adjustments for each size and colour."
                />
              }
            />
            <Route
              path="reports"
              element={
                <ComingSoon
                  title="Reports"
                  intro="How the shop is really doing."
                  note="Sales, profit, best sellers and low stock will appear here."
                />
              }
            />
            <Route
              path="staff"
              element={
                <ComingSoon
                  title="Staff"
                  intro="Who can use the till."
                  note="Manage attendants and their access here."
                />
              }
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
