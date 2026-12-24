import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { ComingSoon } from './pages/ComingSoon'
import { Products } from './pages/Products'
import { Stock } from './pages/Stock'
import { Sell } from './pages/Sell'
import { Customers } from './pages/Customers'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="sales" element={<Sell />} />
          <Route path="products" element={<Products />} />
          <Route path="customers" element={<Customers />} />

          <Route element={<RequireAuth role="owner" />}>
            <Route path="stock" element={<Stock />} />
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
