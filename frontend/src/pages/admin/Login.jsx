import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useAuth } from '../../hooks/useAuth'
import Button from '../../components/ui/Button'
import logo from '../../assets/landing/logo.webp'
import polaDesktop from '../../assets/landing/hero-desktop.webp'
import polaMobile from '../../assets/landing/hero-mobile.webp'
import fotoMackster from '../../assets/menu/mackster.webp'
import fotoBites from '../../assets/menu/mac-bites.webp'
import Lengkung from '../../components/Lengkung'

const HOME = '/dapur/beranda'

// Halaman login admin di rute tersembunyi /dapur (Figma: "Admin — Login").
export default function Login() {
  const { admin, setAdmin } = useAuth()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lockedUntil, setLockedUntil] = useState(0)
  const [now, setNow] = useState(Date.now())

  // Hitung mundur selama dikunci rate limit (429)
  useEffect(() => {
    if (lockedUntil <= Date.now()) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [lockedUntil])

  const secondsLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000))
  const locked = secondsLeft > 0

  if (admin) return <Navigate to={HOME} replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      setAdmin(await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }))
      navigate(HOME, { replace: true })
    } catch (err) {
      if (err.status === 429) {
        setNow(Date.now())
        setLockedUntil(Date.now() + (err.retryAfter || 15 * 60) * 1000)
      } else {
        setError(err.status ? err.message : 'Tidak bisa terhubung ke server. Coba lagi.')
      }
    } finally {
      setLoading(false)
    }
  }

  const mmss = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
  const inputClass =
    'w-full rounded-lg bg-krem-field px-4 py-3 text-ungu-gelap outline-none focus:ring-2 focus:ring-ungu'

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-ungu-gelap text-ungu-gelap lg:flex-row lg:gap-8 lg:bg-kuning lg:p-5">
      <meta name="robots" content="noindex, nofollow" />
      <title>Masuk Admin · Macyourmoo</title>
      {/* Desktop: latar kuning berpola makaroni seperti hero halaman pelanggan */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 hidden bg-[length:1440px_auto] bg-repeat lg:block"
        style={{ backgroundImage: `url("${polaDesktop}")` }} />

      <section className="relative isolate overflow-hidden bg-ungu-gelap px-6 pb-12 pt-10 text-white lg:flex lg:w-[54%] lg:flex-col lg:rounded-3xl lg:p-14 lg:pb-28">
        {/* Pola makaroni yang sama dengan hero halaman pelanggan, diredupkan di atas ungu */}
        <picture>
          <source media="(min-width: 1024px)" srcSet={polaDesktop} />
          <img src={polaMobile} alt="" className="absolute inset-0 -z-10 size-full object-cover object-top opacity-40" />
        </picture>
        <p className="relative z-10 flex items-center gap-3 text-lg font-extrabold lg:text-[22px]">
          <img src={logo} alt="" className="h-10 w-[50px] object-contain lg:h-12 lg:w-[60px]" />
          Macyourmoo
        </p>
        <div className="relative z-10 mt-6 lg:mt-auto">
          <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-abu-label lg:text-sm">Ruang kerja admin</p>
          <h1 className="mt-2 font-lilita text-[44px] leading-[0.95] lg:text-[clamp(56px,6.2vw,92px)]">Dapur<br /><span className="text-kuning">Macyourmoo</span></h1>
          <p className="mt-4 max-w-md text-sm font-medium text-white/80 lg:text-[17px]">
            Kelola pre-order, tagihan, dan jadwal masak Macyourmoo dari satu dasbor
          </p>
          {/* Apa saja yang bisa dilakukan di dasbor */}
          <ul className="mt-7 hidden max-w-[390px] flex-col gap-3 lg:flex [@media(max-height:759px)]:!hidden">
            {[
              ['M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z', 'Konfirmasi pesanan & kirim tagihan lewat WhatsApp'],
              ['M9 2h6a1 1 0 011 1v2a1 1 0 01-1 1H9a1 1 0 01-1-1V3a1 1 0 011-1zM16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01', 'Daftar masak per tanggal, lengkap dengan catatan pelanggan'],
              ['M3 3v18h18M18 17V9M13 17V5M8 17v-3', 'Rekap omzet harian dan mingguan'],
            ].map(([d, t]) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 text-[15px] font-semibold backdrop-blur-sm">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-kuning text-ungu-gelap">
                  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        {/* Foto menu melayang di atas lengkungan, seperti hero halaman pelanggan */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-4 bottom-14 hidden h-[230px] w-[270px] xl:block [@media(max-height:619px)]:!hidden">
          <img src={fotoMackster} alt="" className="absolute right-0 top-4 w-[200px] rotate-6 animate-melayang drop-shadow-[0_30px_30px_rgba(0,0,0,0.45)]" />
          <img src={fotoBites} alt="" className="absolute bottom-0 left-0 w-[110px] -rotate-12 animate-melayang drop-shadow-[0_20px_20px_rgba(0,0,0,0.45)] [animation-delay:-1.2s]" />
        </div>
        <Lengkung warna={['#4d00c9', '#f9b822']} className="absolute inset-x-0 bottom-0 hidden h-[90px] lg:block" />
      </section>

      <div className="relative -mt-6 flex-1 rounded-t-3xl bg-white px-6 pb-10 pt-6 lg:mt-0 lg:flex lg:flex-col lg:justify-center lg:rounded-none lg:bg-transparent lg:px-0 lg:pb-0">
        <form
          onSubmit={handleSubmit}
          className="mx-auto w-full max-w-sm lg:rounded-3xl lg:bg-white lg:p-9 lg:shadow-sm"
          noValidate
        >
          <h2 className="text-2xl font-bold">Masuk Admin</h2>
          <p className="mt-1 text-sm text-abu">Khusus admin Macyourmoo · sesi aman dengan cookie httpOnly</p>

          <label htmlFor="username" className="mt-6 block text-sm font-medium">Username</label>
          <input
            id="username"
            className={`${inputClass} mt-2`}
            autoComplete="username"
            maxLength={50}
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <label htmlFor="password" className="mt-5 block text-sm font-medium">Kata sandi</label>
          <div className="relative mt-2">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={`${inputClass} pr-20`}
              autoComplete="current-password"
              maxLength={200}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={error ? 'login-error' : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-3 flex items-center px-1 text-abu hover:text-ungu-gelap"
              aria-pressed={showPassword}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            >
              {/* Mata = tampilkan; mata dicoret = sembunyikan lagi */}
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {showPassword
                  ? <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.1A9.8 9.8 0 0112 5c5 0 9 4.5 10 7a13 13 0 01-3.1 4.2M6.6 6.6C4.4 8 2.8 10.2 2 12c1 2.5 5 7 10 7 1.8 0 3.4-.6 4.8-1.4" />
                  : <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z" />}
              </svg>
            </button>
          </div>

          <div className="mt-2 flex items-start justify-between gap-3">
            <p id="login-error" role="alert" className="min-h-5 text-sm text-red-600">
              {error && `⚠ ${error}`}
            </p>
            <Link to="/dapur/lupa-sandi" className="shrink-0 text-sm font-bold text-ungu hover:underline">Lupa kata sandi?</Link>
          </div>

          <Button type="submit" memuat={loading} teksMemuat="Memeriksa…" disabled={locked || !username || !password} className="mt-3 w-full">
            Masuk
          </Button>

          {locked && (
            <div role="status" className="mt-5 rounded-lg bg-krem-field px-4 py-3 text-sm lg:bg-transparent lg:px-0">
              <p className="font-semibold">Terlalu banyak percobaan</p>
              <p>Coba lagi dalam {mmss}. Batas 5 percobaan per 15 menit.</p>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
