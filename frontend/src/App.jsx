import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Landing from './pages/public/Landing.jsx'
import ErrorBoundary from './components/ui/ErrorBoundary.jsx'
// Halaman publik selain beranda juga dimuat terpisah supaya JS awal beranda (LCP di HP) lebih kecil
const Order = lazy(() => import('./pages/public/Order.jsx'))
const OrderSummary = lazy(() => import('./pages/public/OrderSummary.jsx'))
const OrderStatus = lazy(() => import('./pages/public/OrderStatus.jsx'))
const NotFound = lazy(() => import('./pages/public/NotFound.jsx'))
const Review = lazy(() => import('./pages/public/Review.jsx'))
const Rules = lazy(() => import('./pages/public/Rules.jsx'))
const Privacy = lazy(() => import('./pages/public/Privacy.jsx'))
// Dasbor dipisah dari bundle pembeli agar beranda tidak mengunduh kode admin
const Login = lazy(() => import('./pages/admin/Login.jsx'))
const MacLab = lazy(() => import('./pages/admin/MacLab.jsx'))
const Menus = lazy(() => import('./pages/admin/Menus.jsx'))
const Orders = lazy(() => import('./pages/admin/Orders.jsx'))
const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'))
const OrderDetail = lazy(() => import('./pages/admin/OrderDetail.jsx'))
const Reviews = lazy(() => import('./pages/admin/Reviews.jsx'))
const Settings = lazy(() => import('./pages/admin/Settings.jsx'))
const Kitchen = lazy(() => import('./pages/admin/Kitchen.jsx'))
const Recap = lazy(() => import('./pages/admin/Recap.jsx'))
const Lainnya = lazy(() => import('./pages/admin/Lainnya.jsx'))
const Akun = lazy(() => import('./pages/admin/Akun.jsx'))
const LupaSandi = lazy(() => import('./pages/admin/LupaSandi.jsx'))
const AdminLayout = lazy(() => import('./components/admin/AdminLayout.jsx'))

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/pesan" element={<Order />} />
          <Route path="/pesanan/terkirim" element={<OrderSummary />} />
          <Route path="/s/:token" element={<OrderStatus />} />
          <Route path="/ulasan/:token" element={<Review />} />
          <Route path="/aturan" element={<Rules />} />
          <Route path="/privasi" element={<Privacy />} />
          {/* Rute admin tersembunyi (KF 9.2): /dapur = login, halaman lain wajib sesi */}
          <Route path="/dapur">
            <Route index element={<Login />} />
            <Route path="lupa-sandi" element={<LupaSandi />} />
            <Route element={<AdminLayout />}>
              <Route path="beranda" element={<Dashboard />} />
              <Route path="rekap" element={<Recap />} />
              <Route path="lainnya" element={<Lainnya />} />
              <Route path="pesanan" element={<Orders />} />
              <Route path="pesanan/:id" element={<OrderDetail />} />
              <Route path="ulasan" element={<Reviews />} />
              <Route path="masak" element={<Kitchen />} />
              <Route path="maclab" element={<MacLab />} />
              <Route path="menu" element={<Menus />} />
              <Route path="pengaturan" element={<Settings />} />
              <Route path="akun" element={<Akun />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}