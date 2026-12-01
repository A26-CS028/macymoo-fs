import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../hooks/useAuth'
import Ikon from './Ikon'
import Panduan from './Panduan'
import KonfirmasiKeluar from './KonfirmasiKeluar'
import logo from '../../assets/landing/logo.webp'
import pola from '../../assets/landing/hero-desktop.webp'

// Kerangka semua halaman admin (Figma: Admin Nabila — Desktop: sidebar + top bar; Mobile: tab bar bawah).
// Tanpa sesi sah, dialihkan ke halaman login /dapur. Halaman turunan di HP memakai header dengan tombol kembali.
const OPERASIONAL = [
  { to: '/dapur/beranda', label: 'Dashboard', ikon: 'dashboard' },
  { to: '/dapur/pesanan', label: 'Pesanan Masuk', ikon: 'pesanan', badge: true },
  { to: '/dapur/masak', label: 'Daftar Masak', ikon: 'masak' },
  { to: '/dapur/maclab', label: 'MacLab', ikon: 'pesananBesar' },
  { to: '/dapur/rekap', label: 'Rekap Keuangan', ikon: 'rekap' },
]
const PENGATURAN = [
  { to: '/dapur/menu', label: 'Kelola Menu & Harga', ikon: 'menu' },
  { to: '/dapur/pengaturan', label: 'Bank, QRIS & Tutup Tanggal', ikon: 'bank' },
  { to: '/dapur/ulasan', label: 'Moderasi & Privasi PDP', ikon: 'perisai' },
  { to: '/dapur/akun', label: 'Akun & Keamanan', ikon: 'kunci' },
]
const TAB = [
  { to: '/dapur/beranda', label: 'Beranda', ikon: 'dashboard' },
  { to: '/dapur/pesanan', label: 'Pesanan', ikon: 'pesanan', badge: true, end: true },
  { to: '/dapur/masak', label: 'Masak', ikon: 'masak' },
  { to: '/dapur/rekap', label: 'Rekap', ikon: 'rekap' },
  { to: '/dapur/lainnya', label: 'Lainnya', ikon: 'lainnya' },
]
// Halaman turunan di HP (dibuka dari Lainnya): judul header + tujuan tombol kembali
const TURUNAN = {
  '/dapur/menu': 'Kelola Menu & Harga',
  '/dapur/pengaturan': 'Tutup Tanggal & Pembayaran',
  '/dapur/maclab': 'MacLab',
  '/dapur/ulasan': 'Moderasi & Privasi',
  '/dapur/akun': 'Akun & Keamanan',
}
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

function Popover({ ikon, label, titik, children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const tutup = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', tutup)
    document.addEventListener('keydown', tutup)
    return () => { document.removeEventListener('mousedown', tutup); document.removeEventListener('keydown', tutup) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={label}
        className="relative flex size-11 items-center justify-center rounded-full text-ungu-gelap hover:bg-krem-field">
        <Ikon d={ikon} className="size-6" />
        {titik && <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-[#dc2626] ring-2 ring-white" />}
      </button>
      {open && (
        <div role="dialog" aria-label={label} className="absolute right-0 top-full z-50 mt-2 w-[300px] rounded-[16px] bg-white p-4 text-ungu-gelap shadow-xl ring-1 ring-black/5" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  )
}

// Isi lonceng: ringkasan yang perlu ditindak. shortcut: belum ada notifikasi real-time/WA; tempatnya disiapkan.
function Notifikasi({ r }) {
  const baris = [
    [r?.konfirmasi, 'pesanan menunggu konfirmasi', '/dapur/pesanan'],
    [r?.telat, 'pesanan lewat batas bayar', '/dapur/pesanan'],
    [r?.ulasan, 'ulasan menunggu moderasi', '/dapur/ulasan'],
  ].filter(([n]) => n > 0)
  return (
    <>
      <p className="text-sm font-bold">Notifikasi</p>
      {baris.length ? (
        <ul className="mt-2 flex flex-col">
          {baris.map(([n, teks, to]) => (
            <li key={teks}><Link to={to} className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-krem-field"><span><b>{n}</b> {teks}</span><Ikon d="kanan" className="size-4 text-abu" /></Link></li>
          ))}
        </ul>
      ) : <p className="mt-2 text-sm text-abu">Tidak ada yang perlu ditindak.</p>}
      <p className="mt-3 border-t border-krem-field pt-2 text-xs font-medium text-abu">Notifikasi otomatis segera hadir.</p>
    </>
  )
}

export function NotifLonceng({ r }) {
  const ada = r && r.konfirmasi + r.telat + r.ulasan > 0
  return <Popover ikon="lonceng" label="Notifikasi" titik={ada}><Notifikasi r={r} /></Popover>
}

const SIDEBAR = [...OPERASIONAL, ...PENGATURAN]
// Isi halaman masuk bergeser dari arah menu yang dipilih: HP mendatar (tab bar bawah), desktop tegak
// (sidebar). Arah dikunci saat dipasang supaya render ulang (mis. badge dimuat ulang) tidak memotong
// animasi. Gerak-minimal: tanpa animasi.
function GeserMasuk({ arahHp, arahDesktop, children }) {
  const [kelas] = useState(() => [
    arahHp > 0 ? 'max-lg:motion-safe:animate-geser-kanan' : arahHp < 0 ? 'max-lg:motion-safe:animate-geser-kiri' : '',
    arahDesktop > 0 ? 'lg:motion-safe:animate-geser-bawah' : arahDesktop < 0 ? 'lg:motion-safe:animate-geser-atas' : '',
  ].join(' ').trim())
  return <div className={kelas}>{children}</div>
}

// Posisi menu sidebar yang aktif (relatif ke <nav>), untuk latar sorot yang meluncur
function useSorotSidebar(navRef, deps) {
  const [sorot, setSorot] = useState(null)
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const ukur = () => {
      const a = nav.querySelector('a[aria-current="page"]')
      const n = nav.getBoundingClientRect()
      if (!a || !n.width) return setSorot((s) => s && { ...s, tampil: false })
      const r = a.getBoundingClientRect()
      // animasi baru aktif setelah posisi pertama, supaya tidak meluncur dari atas saat halaman dibuka
      setSorot((s) => ({ top: r.top - n.top, left: r.left - n.left, width: r.width, height: r.height, tampil: true, animasi: !!s?.tampil }))
    }
    ukur()
    const ro = new ResizeObserver(ukur)
    ro.observe(nav)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return sorot
}

export default function AdminLayout() {
  const { admin, setAdmin } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [ringkasan, setRingkasan] = useState(null) // { konfirmasi, telat, ulasan }
  const [panduan, setPanduan] = useState(false)
  const [tanyaKeluar, setTanyaKeluar] = useState(false)
  const [cari, setCari] = useState('')
  const cariRef = useRef(null)
  const tabKe = TAB.findIndex((t) => t.to === pathname)
  const tabLalu = useRef(tabKe)
  useEffect(() => { if (tabKe >= 0) tabLalu.current = tabKe }, [tabKe])
  const arah = tabKe >= 0 && tabLalu.current >= 0 ? Math.sign(tabKe - tabLalu.current) : 0
  const sisiKe = SIDEBAR.findIndex((t) => t.to === pathname)
  const sisiLalu = useRef(sisiKe)
  useEffect(() => { if (sisiKe >= 0) sisiLalu.current = sisiKe }, [sisiKe])
  const arahDesktop = sisiKe >= 0 && sisiLalu.current >= 0 ? Math.sign(sisiKe - sisiLalu.current) : 0
  const navRef = useRef(null)
  const sorot = useSorotSidebar(navRef, [pathname, admin])

  // Angka badge dan notifikasi; dimuat ulang saat pindah halaman supaya ikut berubah setelah aksi
  useEffect(() => {
    if (!admin) return
    Promise.all([api('/admin/orders'), api('/admin/reviews?status=pending').catch(() => ({ reviews: [] }))])
      .then(([{ orders }, { reviews }]) => setRingkasan({
        konfirmasi: orders.filter((o) => o.status === 'menunggu_konfirmasi').length,
        telat: orders.filter((o) => o.status === 'menunggu_pembayaran' && o.payment_overdue).length,
        ulasan: reviews.length,
      }))
      .catch(() => {})
  }, [admin, pathname])

  // ⌘F / Ctrl+F memfokuskan pencarian pesanan (seperti di Figma)
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && cariRef.current?.offsetParent) { e.preventDefault(); cariRef.current.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (admin === undefined) return <p className="p-6 text-sm text-abu" role="status">Memeriksa sesi…</p>
  if (!admin) return <Navigate to="/dapur" replace />

  async function keluar() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setAdmin(null)
  }
  function kirimCari(e) {
    e.preventDefault()
    navigate(`/dapur/pesanan?q=${encodeURIComponent(cari.trim())}`)
  }

  const badge = (r) => (r?.konfirmasi > 0 ? (r.konfirmasi > 12 ? '12+' : String(r.konfirmasi)) : null)
  const tabBar = TAB.some((t) => pathname === t.to)
  const turunan = TURUNAN[pathname]
  // Warna per kelompok menu supaya Operasional dan Pengaturan mudah dibedakan: judul berlabel warna, ikon ikut warnanya
  const navItem = (warnaIkon) => (item) => (
    <li key={item.to}>
      <NavLink to={item.to}
        className={({ isActive }) => `relative flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[14.5px] tracking-[-0.01em] transition-colors duration-300 ${isActive ? 'font-bold text-ungu-gelap' : 'font-medium text-abu hover:bg-krem-field/60 hover:text-ungu-gelap'}`}>
        <Ikon d={item.ikon} className={`size-5 shrink-0 ${warnaIkon}`} />
        <span className="flex-1 leading-tight">{item.label}</span>
        {item.badge && badge(ringkasan) && <span className="text-xs font-bold text-ungu-gelap">{badge(ringkasan)}</span>}
      </NavLink>
    </li>
  )

  return (
    <div className="relative isolate min-h-screen bg-krem-field text-ungu-gelap lg:flex lg:gap-5 lg:p-5">
      {/* Pola makaroni seperti hero halaman pelanggan; tetap di tempat saat halaman digulir, tidak ikut dicetak */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[length:960px_auto] bg-repeat opacity-70 print:hidden"
        style={{ backgroundImage: `url("${pola}")` }} />
      {/* Sidebar desktop */}
      <aside className="sticky top-5 hidden h-[calc(100vh-40px)] w-[250px] shrink-0 flex-col overflow-y-auto rounded-[24px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-white px-5 py-6 lg:flex print:hidden">
        <Link to="/dapur/beranda" className="flex items-center gap-2.5 px-1">
          <img src={logo} alt="" className="h-9 w-auto" />
          <span className="text-[21px] font-extrabold">Macyourmoo</span>
        </Link>
        <nav ref={navRef} aria-label="Menu admin" className="relative mb-8 mt-8 flex flex-col gap-6">
          {/* Latar + garis ungu menu aktif, meluncur ke menu yang dipilih (ukuran = item menu) */}
          {sorot && (
            <span aria-hidden="true"
              className={`pointer-events-none absolute rounded-[12px] bg-krem-field ${sorot.tampil ? '' : 'opacity-0'} ${
                sorot.animasi ? 'transition-[top,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none' : ''}`}
              style={{ top: sorot.top, left: sorot.left, width: sorot.width, height: sorot.height }}>
              <span className="absolute -left-5 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-ungu" />
            </span>
          )}
          <div>
            <p className="mb-1.5 px-3 font-lilita text-[19px] leading-none tracking-wide text-ungu">Operasional</p>
            <ul className="flex flex-col gap-1">{OPERASIONAL.map(navItem('text-ungu'))}</ul>
          </div>
          <div>
            <p className="mb-1.5 px-3 font-lilita text-[19px] leading-none tracking-wide text-kuning-tua">Pengaturan</p>
            <ul className="flex flex-col gap-1">
              {PENGATURAN.map(navItem('text-kuning-tua'))}
              <li>
                <button type="button" onClick={() => setTanyaKeluar(true)} className="flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-[14.5px] font-medium text-abu hover:bg-krem-field/60 hover:text-ungu-gelap">
                  <Ikon d="keluar" className="size-5 text-kuning-tua" />Keluar (Logout)
                </button>
              </li>
            </ul>
          </div>
        </nav>
        <div className="relative mt-auto shrink-0 overflow-hidden rounded-[20px] bg-ungu-gelap p-4 pt-4 text-white">
          <span className="absolute -right-10 -top-10 size-32 rounded-full bg-ungu" aria-hidden="true" />
          <span className="relative flex size-8 items-center justify-center rounded-full bg-kuning text-ungu-gelap"><Ikon d="putar" fill="currentColor" className="size-3.5" /></span>
          <p className="relative mt-3 text-[15px] font-bold leading-snug">Panduan Dasbor Macyourmoo</p>
          <p className="relative text-xs text-abu-label">Video singkat & buku saku PDF operasional</p>
          <button type="button" onClick={() => setPanduan(true)} className="relative mt-3 h-10 w-full rounded-[10px] bg-kuning text-sm font-bold text-ungu-gelap">Buka Panduan</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar desktop */}
        <header className="mb-5 hidden items-center justify-between gap-4 rounded-[24px] bg-white px-4 py-3 lg:flex print:hidden">
          <form onSubmit={kirimCari} role="search" className="relative w-full max-w-[360px]">
            <label htmlFor="cari-global" className="sr-only">Cari pesanan</label>
            <Ikon d="cari" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-abu" />
            <input id="cari-global" ref={cariRef} type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari kode MYM, nama, atau WA"
              className="h-11 w-full rounded-[12px] bg-krem-field pl-11 pr-14 text-sm font-medium outline-none focus:ring-2 focus:ring-ungu" />
            <kbd className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-sans text-xs font-semibold text-abu">{MAC ? '⌘F' : 'Ctrl F'}</kbd>
          </form>
          <div className="flex items-center gap-2">
            <NotifLonceng r={ringkasan} />
            <Popover ikon="chat" label="Pesan">
              <p className="text-sm font-bold">Pesan</p>
              <p className="mt-2 text-sm text-abu">Kotak pesan pelanggan segera hadir. Untuk sekarang, balas pelanggan lewat WhatsApp.</p>
            </Popover>
            <span className="mx-2 h-8 w-px bg-krem-field" aria-hidden="true" />
            <Link to="/dapur/akun" className="flex items-center gap-3 rounded-[12px] py-1 pl-1 pr-2 hover:bg-krem-field" title="Akun & Keamanan">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-krem-field ring-1 ring-[#e4dccb]"><img src={logo} alt="" className="h-6 w-auto" /></span>
              <span className="leading-tight">
                <span className="block font-bold">{admin.username}</span>
                <span className="block text-sm text-abu">Admin</span>
              </span>
            </Link>
          </div>
        </header>

        {/* HP: header halaman turunan */}
        {turunan && (
          <header className="flex items-center gap-4 px-5 pb-1 pt-5 lg:hidden">
            <Link to="/dapur/lainnya" aria-label="Kembali ke Lainnya"><Ikon d="kembali" className="size-6" /></Link>
            <h1 className="text-xl font-extrabold">{turunan}</h1>
          </header>
        )}

        <main className={`px-4 pt-4 lg:p-0 ${tabBar ? 'pb-24 lg:pb-0' : 'pb-6'}`}>
          {/* key hanya berganti antar-menu utama, jadi halaman lain (mis. detail pesanan) tidak dipasang ulang */}
          <GeserMasuk key={tabKe >= 0 || sisiKe >= 0 ? pathname : 'lain'} arahHp={arah} arahDesktop={arahDesktop}>
            <Outlet context={{ ...admin, ringkasan, bukaPanduan: () => setPanduan(true), keluar: () => setTanyaKeluar(true), perbaruiAdmin: (ubah) => setAdmin((a) => ({ ...a, ...ubah })) }} />
          </GeserMasuk>
        </main>
      </div>

      {/* HP: tab bar bawah di halaman utama */}
      {tabBar && (
        <nav aria-label="Menu admin" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(30,5,77,0.08)] lg:hidden print:hidden">
          {/* Garis penanda tab aktif (40px, di tengah kolom 20%) meluncur ke tab yang dipilih */}
          <span aria-hidden="true"
            className="pointer-events-none absolute top-0 h-1 w-10 rounded-b-full bg-ungu transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ left: `calc(${tabKe * 20 + 10}% - 20px)` }} />
          {TAB.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) => `relative flex flex-col items-center gap-1 pb-2.5 pt-3 text-xs transition-colors duration-300 ${isActive ? 'font-bold text-ungu' : 'font-semibold text-abu'}`}>
              <span className="relative">
                <Ikon d={t.ikon} className="size-6" />
                {t.badge && badge(ringkasan) && <span className="absolute -right-3 -top-1.5 text-[10px] font-bold text-[#dc2626]">{badge(ringkasan)}</span>}
              </span>
              {t.label}
            </NavLink>
          ))}
        </nav>
      )}

      {panduan && <Panduan onClose={() => setPanduan(false)} />}
      {tanyaKeluar && <KonfirmasiKeluar username={admin.username} onBatal={() => setTanyaKeluar(false)} onKeluar={keluar} />}
    </div>
  )
}
