import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { bertentangan } from '../../utils/sentimen'
import Ikon from '../../components/admin/Ikon'
import bintang from '../../assets/landing/icon-bintang.svg'
import bintangKosong from '../../assets/landing/icon-bintang-kosong.svg'

// Moderasi Ulasan (Figma: Moderasi & Privasi PDP, bagian ulasan). Tolak hanya spam, kata kasar,
// atau data pribadi; bukan ulasan negatif. Ulasan yang tampil ada di beranda ("Kata mereka").
const TAB = [['pending', 'Menunggu'], ['approved', 'Tampil'], ['rejected', 'Disembunyikan'], ['keluhan', 'Keluhan']]
const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
// Penanda bantu: kemungkinan nomor HP di komentar (data pribadi)
const adaNomor = (s) => /(?:\+?62|0)8[\d\s-]{7,}/.test(s || '')

function AnonimkanPelanggan() {
  const [hp, setHp] = useState('')
  const [busy, setBusy] = useState(false)
  const [hasil, setHasil] = useState(null) // { ok, text, codes }

  async function anonimkan(e) {
    e.preventDefault()
    const nomor = hp.replace(/[\s-]/g, '')
    if (!nomor) return
    if (!window.confirm(`Anonimkan semua pesanan dengan nomor ${hp.trim()}?\n\nNama, nomor HP, dan alamat dihapus permanen dan tidak bisa dikembalikan. Menu, total, dan pembayaran tetap untuk rekap.`)) return
    setBusy(true); setHasil(null)
    try {
      const r = await api('/admin/customers/anonymize', { method: 'POST', body: JSON.stringify({ phone: nomor }) })
      setHasil({ ok: true, text: `${r.anonymized_orders} pesanan dianonimkan`, codes: r.order_codes })
      setHp('')
    } catch (err) {
      const text = err.status === 404 ? 'Tidak ada pesanan dengan nomor ini. Cek lagi nomornya.'
        : err.status === 400 ? err.details?.[0]?.message || err.message // mis. "Nomor HP tidak valid. Contoh: …"
          : err.message // 409: pesanan yang masih berjalan disebut kodenya
      setHasil({ ok: false, text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-[20px] bg-white p-5 lg:p-6" aria-labelledby="judul-anonim">
      <div className="flex items-start justify-between gap-2">
        <h2 id="judul-anonim" className="text-lg font-bold">Anonimkan Data Pelanggan</h2>
        <span className="text-xs font-bold text-ungu">UU PDP</span>
      </div>
      <p className="mt-1 text-[13px] font-medium text-abu">Hapus nama, nomor HP, dan alamat atas permintaan pelanggan. Omzet & rekap tetap tersimpan.</p>
      <form onSubmit={anonimkan}>
        <label htmlFor="anonim-hp" className="sr-only">Nomor HP pelanggan</label>
        <div className="relative mt-4">
          <Ikon d="cari" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-abu" />
          <input id="anonim-hp" type="tel" inputMode="tel" autoComplete="off" placeholder="0812-3456-7781" value={hp}
            onChange={(e) => { setHp(e.target.value); setHasil(null) }}
            className="h-12 w-full rounded-[12px] bg-krem-field pl-11 pr-4 text-[15px] font-medium outline-none focus:ring-2 focus:ring-ungu/40" />
        </div>
        <button type="submit" disabled={busy || !hp.trim()}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#dc2626] text-[15px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
          <Ikon d="anonim" />{busy ? 'Menganonimkan…' : 'Anonimkan Nomor HP'}
        </button>
      </form>
      <p className="mt-2 text-xs font-semibold text-[#dc2626]">Tindakan permanen. Pesanan yang masih berjalan harus selesai atau dibatalkan dulu.</p>
      {hasil && (
        <div role={hasil.ok ? 'status' : 'alert'} className={`mt-4 rounded-[12px] px-4 py-3 text-sm font-bold ${hasil.ok ? 'bg-ungu-gelap text-white' : 'bg-[#fde8e8] text-[#b91c1c]'}`}>
          {hasil.ok ? `✓ ${hasil.text}` : hasil.text}
          {hasil.codes?.length > 0 && <p className="mt-1 text-xs font-semibold text-white/80">{hasil.codes.join(', ')}</p>}
        </div>
      )}
    </section>
  )
}

// Keluhan dari chat MooBot (bukan ulasan): hanya dibaca dan dihapus, tidak pernah tampil di publik.
function DaftarKeluhan({ list, setList, gagalMuat }) {
  const [error, setError] = useState('')
  const [menghapus, setMenghapus] = useState(null)

  async function hapus(k) {
    if (!window.confirm('Hapus keluhan ini?\n\nKeluhan akan hilang permanen dan tidak bisa dikembalikan.')) return
    setMenghapus(k.id); setError('')
    try {
      await api(`/admin/complaints/${k.id}`, { method: 'DELETE' })
      setList((l) => l.filter((x) => x.id !== k.id))
    } catch (e) {
      setError(e.message)
    } finally {
      setMenghapus(null)
    }
  }

  return (
    <>
      <p className="mt-3 text-xs font-medium text-abu">Chat MooBot tidak beridentitas: tidak ada nama, nomor, atau kode pesanan. Tampil maksimal 100 terbaru.</p>
      {(error || gagalMuat) && <p role="alert" className="mt-4 rounded-[10px] bg-[#fde8e8] px-4 py-3 text-sm font-semibold text-[#b91c1c]">{error || gagalMuat}</p>}
      {!list && !gagalMuat && <p role="status" className="py-8 text-center text-sm font-semibold text-abu">Memuat keluhan…</p>}
      {list && !list.length && <p className="py-8 text-center text-sm font-semibold text-abu">Tidak ada keluhan.</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {(list || []).map((k) => (
          <li key={k.id} className="rounded-[18px] bg-white p-4 lg:bg-krem-field lg:p-5">
            <p className="text-xs font-medium text-abu">{tgl.format(new Date(k.created_at))} WIB</p>
            <p className="mt-2 whitespace-pre-wrap break-words text-[15px] font-medium">{k.user_message}</p>
            {adaNomor(k.user_message) && <p className="mt-1 text-xs font-bold text-[#d97706]">⚠ Terdeteksi nomor HP · data pribadi, hapus bila tidak diperlukan</p>}
            <button type="button" disabled={menghapus !== null} onClick={() => hapus(k)}
              className="mt-3 h-10 w-full rounded-[10px] bg-krem-field px-4 text-sm font-bold text-[#b91c1c] hover:bg-[#fde8e8] disabled:opacity-50 lg:h-9 lg:w-auto lg:bg-white">
              {menghapus === k.id ? 'Menghapus…' : 'Hapus'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Reviews() {
  const [list, setList] = useState(null)
  const [tab, setTab] = useState('pending')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)

  const [keluhan, setKeluhan] = useState(null)
  const [gagalKeluhan, setGagalKeluhan] = useState('')

  const load = () => api('/admin/reviews').then((r) => setList(r.reviews)).catch((e) => setError(e.message))
  useEffect(() => {
    load()
    api('/admin/complaints').then((r) => setKeluhan(r.complaints)).catch((e) => setGagalKeluhan(e.message))
  }, [])

  async function moderasi(r, status) {
    setBusy(r.id); setError('')
    try {
      const updated = await api(`/admin/reviews/${r.id}`, { method: 'PATCH', body: JSON.stringify({ moderation_status: status }) })
      setList((l) => l.map((x) => (x.id === r.id ? updated : x)))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(null)
    }
  }

  const shown = (list || []).filter((r) => r.moderation_status === tab)

  const jumlah = (k) => (list ? list.filter((r) => r.moderation_status === k).length : '–')

  return (
    <div className="mx-auto max-w-[1180px] pb-10">
      <div className="hidden lg:block">
        <h1 className="text-[30px] font-extrabold">Moderasi & Privasi PDP</h1>
        <p className="text-sm font-medium text-abu">Tinjau ulasan dan penuhi permintaan anonimisasi data</p>
      </div>

      <div className="grid gap-4 lg:mt-5 lg:grid-cols-[650fr_420fr] lg:gap-5">
        <section className="lg:rounded-[20px] lg:bg-white lg:p-6" aria-labelledby="judul-moderasi">
          <div className="hidden items-start justify-between gap-3 lg:flex">
            <div>
              <h2 id="judul-moderasi" className="text-lg font-bold">{tab === 'keluhan' ? 'Keluhan MooBot' : 'Moderasi Ulasan Terverifikasi'}</h2>
              <p className="text-[13px] font-medium text-abu">{tab === 'keluhan' ? 'Dari chat MooBot, tidak tampil di ulasan publik' : 'Hanya dari link token, maks 7 hari setelah pesanan Selesai'}</p>
            </div>
            {tab !== 'keluhan' && <p className="shrink-0 text-xs font-bold">Menunggu {jumlah('pending')} · Tampil {jumlah('approved')} · Disembunyikan {jumlah('rejected')}</p>}
          </div>
          <div role="tablist" aria-label="Ulasan dan keluhan" className="flex flex-wrap gap-x-3 whitespace-nowrap border-b border-abu-label/40 text-[13px] font-semibold sm:gap-x-5 sm:text-sm lg:mt-4">
            {TAB.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                className={`-mb-px border-b-2 pb-2 ${tab === k ? 'border-ungu-gelap text-ungu-gelap' : 'border-transparent text-abu hover:text-ungu-gelap'}`}>
                {label} {k === 'keluhan' ? keluhan?.length : list && jumlah(k)}
              </button>
            ))}
          </div>
          {tab === 'keluhan' ? <DaftarKeluhan list={keluhan} setList={setKeluhan} gagalMuat={gagalKeluhan} /> : (
          <>
          <p className="mt-3 text-xs font-medium text-abu">Tolak hanya spam, kata kasar, atau data pribadi; bukan ulasan negatif.</p>

          {error && <p role="alert" className="mt-4 rounded-[10px] bg-[#fde8e8] px-4 py-3 text-sm font-semibold text-[#b91c1c]">{error}</p>}
          {!list && !error && <p role="status" className="py-8 text-center text-sm font-semibold text-abu">Memuat ulasan…</p>}
          {list && !shown.length && <p className="py-8 text-center text-sm font-semibold text-abu">Tidak ada ulasan di sini.</p>}

          <ul className="mt-4 flex flex-col gap-3">
        {shown.map((r) => (
          <li key={r.id} className="rounded-[18px] bg-white p-4 lg:bg-krem-field lg:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex gap-0.5" role="img" aria-label={`${r.rating} dari 5 bintang`}>
                  {[1, 2, 3, 4, 5].map((n) => <img key={n} src={n <= r.rating ? bintang : bintangKosong} alt="" className="size-4" />)}
                </span>
                <span className="text-sm font-bold text-ungu">{r.order_code}</span>
              </div>
              <span className="text-xs font-medium text-abu">{tgl.format(new Date(r.created_at))}</span>
            </div>
            <p className="mt-2 text-[15px] font-medium">{r.comment || <span className="text-abu">Tanpa komentar</span>}</p>
            {r.sentiment && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-abu">
                {bertentangan(r.rating, r.sentiment.label) ? (
                  <>
                    <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 font-bold text-[#92400e]">Perlu dibaca</span>
                    <span>model AI tidak sejalan dengan bintang</span>
                  </>
                ) : (
                  <>
                    <span className={`rounded-full px-2 py-0.5 font-bold ${r.sentiment.label === 'positif' ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fde8e8] text-[#b91c1c]'}`}>
                      {r.sentiment.label === 'positif' ? 'Positif' : 'Negatif'}
                    </span>
                    <span>menurut model AI{r.sentiment.score != null && ` · skor ${Math.round(r.sentiment.score * 100)}/100`}</span>
                  </>
                )}
              </p>
            )}
            {adaNomor(r.comment) && <p className="mt-1 text-xs font-bold text-[#d97706]">⚠ Terdeteksi nomor HP · sembunyikan bila berisi data pribadi</p>}
            <div className="mt-3 flex gap-2">
              {r.moderation_status !== 'approved' && (
                <button type="button" disabled={busy === r.id} onClick={() => moderasi(r, 'approved')} className="h-10 flex-1 rounded-[10px] bg-ungu px-4 text-sm font-bold text-white disabled:opacity-50 lg:h-9 lg:flex-none">Tampilkan</button>
              )}
              {r.moderation_status !== 'rejected' && (
                <button type="button" disabled={busy === r.id} onClick={() => moderasi(r, 'rejected')} className="h-10 flex-1 rounded-[10px] bg-krem-field px-4 text-sm font-bold hover:bg-[#ece4d6] disabled:opacity-50 lg:h-9 lg:flex-none lg:bg-transparent lg:hover:bg-white">Sembunyikan</button>
              )}
            </div>
          </li>
        ))}
          </ul>
          </>
          )}
        </section>

        {/* Anonimisasi data pelanggan (UU PDP, KF "Anonimkan data"): nama, HP, alamat dikosongkan di semua pesanan
            dengan nomor itu. Tidak ada tabel riwayat; pesanan yang sudah dianonimkan tampil "Dianonimkan". */}
        <div>
          <AnonimkanPelanggan />
        </div>
      </div>
    </div>
  )
}
