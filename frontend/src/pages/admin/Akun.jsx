import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../../api/client'
import { ErrorBox, fieldCls, labelCls } from '../../components/admin/Modal'
import Button from '../../components/ui/Button'
import Toast from '../../components/ui/Toast'

// Akun & Keamanan: ganti username, kata sandi, dan email pemulihan (untuk lupa kata sandi).
// Semua perubahan wajib kata sandi saat ini. Email baru tersimpan setelah kode dari email dimasukkan.
const kartu = 'rounded-[20px] bg-white p-5 lg:p-6'
const kirim = (path, method, body) => api(path, { method, body: JSON.stringify(body) })

function Sandi({ id, label, value, onChange, autoComplete = 'current-password', hint }) {
  const [lihat, setLihat] = useState(false)
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className="relative">
        <input id={id} type={lihat ? 'text' : 'password'} className={`${fieldCls} pr-20`} maxLength={200} autoComplete={autoComplete}
          value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-info` : undefined} />
        <button type="button" onClick={() => setLihat((v) => !v)} aria-pressed={lihat}
          className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-bold text-ungu hover:bg-white">
          {lihat ? 'Sembunyikan' : 'Lihat'}
        </button>
      </div>
      {hint && <p id={`${id}-info`} className="mt-1 text-xs font-medium text-abu">{hint}</p>}
    </div>
  )
}

function Username({ akun, onSaved }) {
  const [username, setUsername] = useState('')
  const [sandi, setSandi] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function simpan(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const r = await kirim('/admin/account/username', 'PATCH', { username, current_password: sandi })
      setUsername(''); setSandi('')
      onSaved(r, `Username diganti jadi ${r.username}. Pakai username ini saat masuk berikutnya.`)
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={simpan} className={`${kartu} flex flex-col gap-3`} aria-labelledby="judul-username" noValidate>
      <div>
        <h2 id="judul-username" className="text-lg font-bold">Username</h2>
        <p className="text-[13px] font-medium text-abu">Sekarang: <b className="text-ungu-gelap">{akun.username}</b></p>
      </div>
      <div>
        <label htmlFor="username-baru" className={labelCls}>Username baru</label>
        <input id="username-baru" className={fieldCls} maxLength={50} autoComplete="username" value={username}
          onChange={(e) => setUsername(e.target.value)} aria-describedby="username-info" />
        <p id="username-info" className="mt-1 text-xs font-medium text-abu">3–50 karakter: huruf, angka, titik, garis bawah, atau tanda minus</p>
      </div>
      <Sandi id="username-sandi" label="Kata sandi saat ini" value={sandi} onChange={setSandi} />
      <ErrorBox error={error} />
      <Button type="submit" memuat={busy} teksMemuat="Menyimpan…" disabled={!username.trim() || !sandi} className="mt-auto">Simpan username</Button>
    </form>
  )
}

function KataSandi({ onSaved }) {
  const [lama, setLama] = useState('')
  const [baru, setBaru] = useState('')
  const [ulang, setUlang] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const beda = ulang && baru !== ulang

  async function simpan(e) {
    e.preventDefault()
    if (beda) return
    setBusy(true); setError(null)
    try {
      await kirim('/admin/account/password', 'PATCH', { current_password: lama, new_password: baru })
      setLama(''); setBaru(''); setUlang('')
      onSaved(null, 'Kata sandi diganti. Perangkat lain perlu masuk lagi.')
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={simpan} className={`${kartu} flex flex-col gap-3`} aria-labelledby="judul-sandi" noValidate>
      <div>
        <h2 id="judul-sandi" className="text-lg font-bold">Kata sandi</h2>
        <p className="text-[13px] font-medium text-abu">Setelah diganti, semua perangkat lain otomatis keluar</p>
      </div>
      <Sandi id="sandi-lama" label="Kata sandi saat ini" value={lama} onChange={setLama} />
      <Sandi id="sandi-baru" label="Kata sandi baru" value={baru} onChange={setBaru} autoComplete="new-password" hint="Minimal 10 karakter, berbeda dari yang sekarang" />
      <div>
        <Sandi id="sandi-ulang" label="Ulangi kata sandi baru" value={ulang} onChange={setUlang} autoComplete="new-password" />
        {beda && <p role="alert" className="mt-1 text-xs font-semibold text-[#dc2626]">Belum sama dengan kata sandi baru</p>}
      </div>
      <ErrorBox error={error} />
      <Button type="submit" memuat={busy} teksMemuat="Menyimpan…" disabled={!lama || baru.length < 10 || baru !== ulang} className="mt-auto">Ganti kata sandi</Button>
    </form>
  )
}

function EmailPemulihan({ akun, onSaved }) {
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [tujuan, setTujuan] = useState(null) // email yang sedang menunggu kode
  const [kode, setKode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function mintaKode(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const r = await kirim('/admin/account/email', 'POST', { email, current_password: sandi })
      setTujuan(r.sent_to); setSandi(''); setKode('')
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  async function verifikasi(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const r = await kirim('/admin/account/email/verify', 'POST', { code: kode })
      setTujuan(null); setEmail(''); setKode('')
      onSaved(r, `Email ${r.email} terverifikasi. Pakai email ini bila lupa kata sandi.`)
    } catch (err) { setError(err) } finally { setBusy(false) }
  }

  return (
    <section className={`${kartu} flex flex-col gap-3 lg:col-span-2`} aria-labelledby="judul-email">
      <div>
        <h2 id="judul-email" className="text-lg font-bold">Email pemulihan</h2>
        <p className="text-[13px] font-medium text-abu">
          {akun.email
            ? <>Terverifikasi: <b className="text-ungu-gelap">{akun.email}</b>. Kode lupa kata sandi dikirim ke sini.</>
            : 'Belum ada. Tanpa email, kata sandi yang terlupa hanya bisa direset oleh tim pengembang.'}
        </p>
      </div>
      {!akun.email_ready && (
        <p role="status" className="rounded-[10px] bg-krem-field px-3 py-2 text-sm font-semibold">Pengiriman email belum diatur di server. Hubungi tim pengembang.</p>
      )}

      {!tujuan ? (
        <form onSubmit={mintaKode} className="grid gap-3 lg:grid-cols-[1fr_1fr_auto] lg:items-end" noValidate>
          <div>
            <label htmlFor="email-baru" className={labelCls}>{akun.email ? 'Ganti ke email' : 'Email'}</label>
            <input id="email-baru" type="email" inputMode="email" autoComplete="email" maxLength={254} className={fieldCls}
              placeholder="macyourmoo@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Sandi id="email-sandi" label="Kata sandi saat ini" value={sandi} onChange={setSandi} />
          <Button type="submit" memuat={busy} teksMemuat="Mengirim…" disabled={!email.trim() || !sandi || !akun.email_ready}>Kirim kode</Button>
        </form>
      ) : (
        <form onSubmit={verifikasi} className="flex flex-col gap-3" noValidate>
          <p role="status" className="rounded-[10px] bg-krem-field px-3 py-2 text-sm font-semibold">
            Kode 6 angka dikirim ke <b>{tujuan}</b>. Cek kotak masuk dan folder spam; kode berlaku 15 menit.
          </p>
          <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <label htmlFor="kode-email" className={labelCls}>Kode verifikasi</label>
              <input id="kode-email" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456"
                className={`${fieldCls} text-center text-xl font-extrabold tracking-[0.4em]`}
                value={kode} onChange={(e) => setKode(e.target.value.replace(/\D/g, ''))} />
            </div>
            <Button type="submit" memuat={busy} teksMemuat="Memeriksa…" disabled={kode.length !== 6}>Verifikasi</Button>
          </div>
          <button type="button" onClick={() => { setTujuan(null); setError(null) }} className="self-start text-sm font-bold text-ungu hover:underline">
            Ganti email atau kirim ulang kode
          </button>
        </form>
      )}
      <ErrorBox error={error} />
    </section>
  )
}

export default function Akun() {
  const admin = useOutletContext()
  const [akun, setAkun] = useState(null)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => { api('/admin/account').then(setAkun).catch(setError) }, [])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(t)
  }, [notice])

  // Perbarui data di halaman ini dan nama di header dasbor
  const saved = (ubah, pesan) => {
    if (ubah) {
      setAkun((a) => ({ ...a, ...ubah }))
      if (ubah.username) admin.perbaruiAdmin?.({ username: ubah.username })
    }
    setNotice(pesan)
  }

  return (
    <div className="mx-auto max-w-[960px]">
      <title>Akun & Keamanan · Macyourmoo</title>
      {notice && <Toast judul={notice} onClose={() => setNotice('')} />}
      <h1 className="text-[26px] font-extrabold max-lg:hidden lg:text-[30px]">Akun & Keamanan</h1>
      <p className="text-sm font-medium text-abu max-lg:hidden">Username, kata sandi, dan email untuk lupa kata sandi</p>
      <ErrorBox error={error} />
      {akun && (
        <div className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-5">
          <Username akun={akun} onSaved={saved} />
          <KataSandi onSaved={saved} />
          <EmailPemulihan akun={akun} onSaved={saved} />
        </div>
      )}
    </div>
  )
}
