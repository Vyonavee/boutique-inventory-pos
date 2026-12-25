import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth } from './auth/RequireAuth'
import { Layout } from './components/Layout'
import { Login } from './pages/Login'
import { ResetPassword } from './pages/ResetPassword'
import { Dashboard } from './pages/Dashboard'
import { Products } from './pages/Products'
import { Stock } from './pages/Stock'
import { Sell } from './pages/Sell'
import { Customers } from './pages/Customers'
import { Reports } from './pages/Reports'
import { Staff } from './pages/Staff'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<RequireAuth />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="sales" element={<Sell />} />
          <Route path="products" element={<Products />} />
          <Route path="customers" element={<Customers />} />

          <Route element={<RequireAuth role="owner" />}>
            <Route path="stock" element={<Stock />} />
            <Route path="reports" element={<Reports />} />
            <Route path="staff" element={<Staff />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
