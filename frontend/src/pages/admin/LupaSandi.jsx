import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import Button from '../../components/ui/Button'
import Turnstile from '../../components/Turnstile'
import { ErrorBox, fieldCls, labelCls } from '../../components/admin/Modal'
import logo from '../../assets/landing/logo.webp'

// Lupa kata sandi admin (/dapur/lupa-sandi): 1) email -> kode 6 angka dikirim, 2) kode + kata sandi baru.
// Kode hanya dikirim ke email yang sudah diverifikasi di halaman Akun & Keamanan.
export default function LupaSandi() {
  const [langkah, setLangkah] = useState('email') // email | kode | selesai
  const [email, setEmail] = useState('')
  const [token, setToken] = useState(null)
  const [tsKey, setTsKey] = useState(0)
  const [kode, setKode] = useState('')
  const [baru, setBaru] = useState('')
  const [ulang, setUlang] = useState('')
  const [lihat, setLihat] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState('')

  async function mintaKode(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const r = await api('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email, turnstile_token: token }) })
      setInfo(r.message); setLangkah('kode'); setKode('')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
      setToken(null); setTsKey((k) => k + 1) // token Turnstile sekali pakai
    }
  }

  async function reset(e) {
    e.preventDefault()
    if (baru !== ulang) return
    setBusy(true); setError(null)
    try {
      const r = await api('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email, code: kode, new_password: baru }) })
      setInfo(r.message); setLangkah('selesai')
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-krem-field px-4 py-10 text-ungu-gelap">
      <meta name="robots" content="noindex, nofollow" />
      <title>Lupa Kata Sandi · Macyourmoo</title>
      <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-sm lg:p-9">
        <p className="flex items-center gap-2.5 text-lg font-extrabold">
          <img src={logo} alt="" className="h-9 w-auto" />Macyourmoo
        </p>
        <h1 className="mt-6 text-2xl font-bold">Lupa kata sandi</h1>

        {langkah === 'email' && (
          <form onSubmit={mintaKode} className="mt-1 flex flex-col gap-4" noValidate>
            <p className="text-sm text-abu">Masukkan email pemulihan akun admin. Kode 6 angka akan dikirim ke email itu.</p>
            <div>
              <label htmlFor="lupa-email" className={labelCls}>Email</label>
              <input id="lupa-email" type="email" inputMode="email" autoComplete="email" maxLength={254} className={fieldCls}
                value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <Turnstile resetKey={tsKey} onToken={setToken} />
            <ErrorBox error={error} />
            <Button type="submit" memuat={busy} teksMemuat="Mengirim…" disabled={!email.trim() || !token}>Kirim kode</Button>
          </form>
        )}

        {langkah === 'kode' && (
          <form onSubmit={reset} className="mt-1 flex flex-col gap-4" noValidate>
            <p role="status" className="rounded-[10px] bg-krem-field px-3 py-2 text-sm font-semibold">{info} Kode berlaku 15 menit.</p>
            <div>
              <label htmlFor="lupa-kode" className={labelCls}>Kode dari email</label>
              <input id="lupa-kode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456"
                className={`${fieldCls} text-center text-xl font-extrabold tracking-[0.4em]`}
                value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div>
              <label htmlFor="lupa-baru" className={labelCls}>Kata sandi baru</label>
              <input id="lupa-baru" type={lihat ? 'text' : 'password'} autoComplete="new-password" maxLength={200} className={fieldCls}
                value={baru} onChange={(e) => setBaru(e.target.value)} aria-describedby="lupa-baru-info" />
              <p id="lupa-baru-info" className="mt-1 text-xs font-medium text-abu">Minimal 10 karakter</p>
            </div>
            <div>
              <label htmlFor="lupa-ulang" className={labelCls}>Ulangi kata sandi baru</label>
              <input id="lupa-ulang" type={lihat ? 'text' : 'password'} autoComplete="new-password" maxLength={200} className={fieldCls}
                value={ulang} onChange={(e) => setUlang(e.target.value)} />
              {ulang && baru !== ulang && <p role="alert" className="mt-1 text-xs font-semibold text-[#dc2626]">Belum sama dengan kata sandi baru</p>}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="size-4 accent-ungu" checked={lihat} onChange={(e) => setLihat(e.target.checked)} />
              Tampilkan kata sandi
            </label>
            <ErrorBox error={error} />
            <Button type="submit" memuat={busy} teksMemuat="Menyimpan…" disabled={kode.length !== 6 || baru.length < 10 || baru !== ulang}>Simpan kata sandi baru</Button>
            <button type="button" onClick={() => { setLangkah('email'); setError(null) }} className="self-start text-sm font-bold text-ungu hover:underline">
              Kode tidak masuk? Kirim ulang
            </button>
          </form>
        )}

        {langkah === 'selesai' && (
          <div className="mt-2 flex flex-col gap-4">
            <p role="status" className="rounded-[10px] bg-[#dcfce7] px-3 py-2 text-sm font-semibold text-[#166534]">{info}</p>
            <Link to="/dapur" className="inline-flex h-12 items-center justify-center rounded-[10px] bg-ungu px-[22px] text-[15px] font-bold text-white hover:bg-ungu-tua">Ke halaman masuk</Link>
          </div>
        )}

        {langkah !== 'selesai' && (
          <Link to="/dapur" className="mt-6 block text-center text-sm font-bold text-abu hover:text-ungu-gelap">← Kembali ke halaman masuk</Link>
        )}
      </div>
    </div>
  )
}
