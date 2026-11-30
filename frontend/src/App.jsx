import { Routes, Route } from 'react-router-dom'
import Landing from './pages/public/Landing.jsx'
import Order from './pages/public/Order.jsx'
import OrderSummary from './pages/public/OrderSummary.jsx'
import OrderStatus from './pages/public/OrderStatus.jsx'
import NotFound from './pages/public/NotFound.jsx'
import Review from './pages/public/Review.jsx'
import Rules from './pages/public/Rules.jsx'
import Privacy from './pages/public/Privacy.jsx'
import Login from './pages/admin/Login.jsx'
import MacLab from './pages/admin/MacLab.jsx'
import Menus from './pages/admin/Menus.jsx'
import Orders from './pages/admin/Orders.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import OrderDetail from './pages/admin/OrderDetail.jsx'
import Reviews from './pages/admin/Reviews.jsx'
import Settings from './pages/admin/Settings.jsx'
import Kitchen from './pages/admin/Kitchen.jsx'
import Recap from './pages/admin/Recap.jsx'
import Lainnya from './pages/admin/Lainnya.jsx'
import Akun from './pages/admin/Akun.jsx'
import LupaSandi from './pages/admin/LupaSandi.jsx'
import AdminLayout from './components/admin/AdminLayout.jsx'

export default function App() {
  return (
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
  )
}