import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { rupiah } from '../../utils/format'
import { labelTanggal } from '../../utils/date'
import { pesanWa, waDengan } from '../../utils/pesanWa'
import { simpanPesanan, tanggalTerakhir } from '../../utils/pesananku'
import Navbar from '../../components/Navbar'
import NotFound from './NotFound'
import Modal, { Info } from '../../components/admin/Modal'

// Status & Tagihan pelanggan (Figma: Status & Tagihan desktop / Mobile). Link ber-token dari ringkasan dan WA.
// Setelah dikonfirmasi halaman ini jadi halaman tagihan: nominal yang dibayar = totals.balance_due.
const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const tglJam = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
const BADGE = {
  // Teks memakai warna lebih gelap supaya kontras ≥ 4.5:1 di latar krem/putih; titik tetap warna aslinya
  menunggu_konfirmasi: ['Menunggu Konfirmasi', 'text-[#92400e]', 'bg-[#d97706]'],
  menunggu_pembayaran: ['Menunggu Pembayaran', 'text-[#2563eb]', 'bg-[#2563eb]'],
  diproses: ['Diproses', 'text-ungu', 'bg-ungu'],
  selesai: ['Selesai', 'text-[#166534]', 'bg-[#16a34a]'],
  dibatalkan: ['Dibatalkan', 'text-[#b91c1c]', 'bg-[#dc2626]'],
}
const URUTAN = ['menunggu_konfirmasi', 'menunggu_pembayaran', 'diproses', 'selesai']

const Svg = ({ d, className = 'size-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
const I = {
  centang: 'M5 12l5 5 9-10',
  jam: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z',
  silang: 'M6 6l12 12M18 6L6 18',
  salin: 'M9 9h10a2 2 0 012 2v8a2 2 0 01-2 2h-8a2 2 0 01-2-2V9zM5 15H4a1 1 0 01-1-1V5a2 2 0 012-2h9a1 1 0 011 1v1',
  chat: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z',
  info: 'M12 11v5M12 8h.01M12 21a9 9 0 100-18 9 9 0 000 18z',
  kembali: 'M15 6l-6 6 6 6',
}

function Badge({ status }) {
  const [label, text, dot] = BADGE[status]
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold ${text}`}><span className={`size-2 rounded-full ${dot}`} />{label}</span>
}

function Salin({ text, label, className, iconOnly }) {
  const [ok, setOk] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000) } catch { /* izin clipboard ditolak */ }
  }
  return (
    <button type="button" onClick={copy} className={className} aria-label={label}>
      <Svg d={ok ? I.centang : I.salin} className={iconOnly ? 'size-5' : 'size-4'} />
      <span className={iconOnly ? 'sr-only' : ''} aria-live="polite">{ok ? 'Tersalin' : label}</span>
    </button>
  )
}

// Hitung mundur batas bayar (4 jam setelah tagihan dikirim)
function useSisa(deadline) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!deadline) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [deadline])
  if (!deadline) return null
  const ms = new Date(deadline) - now
  if (ms <= 0) return 'lewat'
  const s = Math.floor(ms / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

const opsiLabel = (it) => it.options.map((o) => (o.option_group === 'pedas' ? `Pedas ${o.name.toLowerCase()}` : o.name)).join(' · ')

function Langkah({ o }) {
  const batal = o.status === 'dibatalkan'
  const idx = URUTAN.indexOf(o.status)
  const terakhir = o.deliveries.at(-1)?.delivery_date
  const sub = {
    menunggu_konfirmasi: tglJam.format(new Date(o.created_at)),
    menunggu_pembayaran: o.pay_timing === 'setelah_kirim' ? 'Bayar setelah dikirim'
      : o.status === 'menunggu_pembayaran' ? `Sekarang${o.pay_deadline_at ? ` · batas ${jam.format(new Date(o.pay_deadline_at))}` : ''}` : 'Setelah dikonfirmasi',
    diproses: 'Setelah bayar tercatat',
    selesai: terakhir ? labelTanggal(terakhir).panjang : '',
  }
  return (
    <>
      <ol className="flex flex-col xl:flex-row xl:items-center">
        {URUTAN.map((k, i) => {
          const selesai = !batal && (i < idx || o.status === 'selesai')
          const kini = !batal && i === idx && o.status !== 'selesai'
          return (
            <li key={k} className="flex gap-3 xl:flex-1 xl:items-center" aria-current={kini ? 'step' : undefined}>
              <div className="flex flex-col items-center xl:flex-row xl:gap-3">
                <span className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] xl:rounded-full ${selesai ? 'bg-ungu text-white' : kini ? 'bg-kuning text-ungu-gelap' : 'bg-krem-field text-abu'}`}>
                  <Svg d={selesai ? I.centang : I.jam} className="size-[18px]" />
                </span>
                {i < URUTAN.length - 1 && <span className={`my-1 h-7 w-0.5 xl:hidden ${selesai ? 'bg-ungu' : 'bg-krem-field'}`} />}
              </div>
              <div className="pb-2 xl:whitespace-nowrap xl:pb-0">
                <p className={`text-[15px] font-bold xl:text-sm ${selesai || kini ? '' : 'text-abu'}`}>{BADGE[k][0]}</p>
                <p className="text-[13px] font-medium text-abu xl:text-xs">{sub[k]}</p>
              </div>
              {i < URUTAN.length - 1 && <span className={`mx-4 hidden h-0.5 min-w-6 flex-1 xl:block ${selesai ? 'bg-ungu' : 'bg-krem-field'}`} />}
            </li>
          )
        })}
      </ol>
      <p className={`mt-2 flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-semibold text-[#b91c1c] xl:ml-4 xl:mt-0 xl:shrink-0 xl:px-3 xl:py-2 ${batal ? 'bg-[#fde8e8]' : 'bg-krem-field'}`}>
        <Svg d={I.silang} className="size-4 shrink-0" />
        <span>
          <span className="xl:block">{batal ? 'Pesanan dibatalkan' : 'Dibatalkan'}</span>{' '}
          {!batal && <span className="xl:block xl:text-[11px] xl:font-medium xl:text-abu">{o.pay_timing === 'di_muka' ? 'oleh penjual bila lewat batas bayar' : 'hanya oleh penjual'}</span>}
        </span>
      </p>
    </>
  )
}


// Minta pembatalan (KF: semua pembatalan dilakukan penjual di dasbor, pelanggan meminta lewat WhatsApp).
// Tombol ini hanya menyusun pesan WA; status tidak berubah sampai penjual memprosesnya.
// Sudah bayar: pembatalan dan pengembalian dana harus dikonfirmasi dulu lewat chat dengan penjual.
const ALASAN = ['Salah pilih menu atau tanggal', 'Ada perubahan rencana', 'Alasan lain (dijelaskan di chat)']

function MintaBatal({ o, tanggalKirim, onClose }) {
  const [alasan, setAlasan] = useState(null)
  const dibayar = o.totals.paid_net
  const teks = pesanWa(
    'Halo Kak, saya ingin membatalkan pesanan Macyourmoo.',
    [`Kode pesanan: ${o.order_code}`, `Tanggal kirim: ${tanggalKirim}`, `Alasan: ${alasan}`],
    dibayar > 0
      ? `Saya sudah membayar ${rupiah(dibayar)}. Mohon konfirmasi pembatalan dan pengembalian dananya ya, terima kasih.`
      : 'Mohon dibantu ya, terima kasih.',
  )
  const href = waDengan(o.wa_link, teks)

  return (
    <Modal title="Minta pembatalan" subtitle={`Pesanan ${o.order_code}`} onClose={onClose} titleId="judul-batal" width="lg:w-[480px]" animasi>
      <div className="flex flex-col gap-4">
        <Info>
          {dibayar > 0
            ? `Kamu sudah membayar ${rupiah(dibayar)}. Pembatalan dan pengembalian dana harus dikonfirmasi dulu lewat chat dengan penjual. Sampai disetujui, pesananmu tetap berjalan.`
            : 'Pesanan belum dibayar. Penjual membatalkannya setelah membaca pesanmu di WhatsApp.'}
        </Info>
        <fieldset>
          <legend className="mb-2 text-[13px] font-bold">Alasan</legend>
          <div className="flex flex-col gap-2">
            {ALASAN.map((a) => (
              <label key={a} className={`flex cursor-pointer items-center gap-3 rounded-[10px] px-4 py-3 text-sm font-semibold transition-colors ${
                alasan === a ? 'bg-ungu-gelap text-white' : 'bg-krem-field hover:bg-[#ece4d6]'}`}>
                <input type="radio" name="alasan-batal" className="size-4 accent-kuning" checked={alasan === a} onChange={() => setAlasan(a)} />
                {a}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-xs font-medium text-abu">Status di halaman ini berubah jadi Dibatalkan setelah penjual memprosesnya.</p>
        <div className="flex flex-col-reverse gap-2 lg:flex-row lg:justify-end">
          <button type="button" onClick={onClose} className="h-12 rounded-[10px] bg-krem-field px-5 text-[15px] font-bold hover:bg-[#ece4d6]">Kembali</button>
          {alasan ? (
            <a href={href} target="_blank" rel="noopener" onClick={onClose}
              className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-ungu px-5 text-[15px] font-bold text-white hover:bg-ungu-tua">
              <Svg d={I.chat} className="size-5" />Kirim lewat WhatsApp
            </a>
          ) : (
            <button type="button" disabled className="flex h-12 cursor-not-allowed items-center justify-center gap-2 rounded-[10px] bg-[#d9d2e6] px-5 text-[15px] font-bold text-white">
              <Svg d={I.chat} className="size-5" />Pilih alasan dulu
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default function OrderStatus() {
  const { token } = useParams()
  const [o, setO] = useState(null)
  const [error, setError] = useState(null)
  const [mintaBatal, setMintaBatal] = useState(false)

  // Membuka halaman ini (mis. dari link WhatsApp) memasukkan pesanan ke pita Pesananmu di beranda lagi,
  // dengan tanggal kirim terbaru, walau sebelumnya disembunyikan
  const load = useCallback(() => api(`/orders/status/${encodeURIComponent(token)}`)
    .then((d) => { setO(d); setError(null); simpanPesanan(d, tanggalTerakhir(d)) }).catch(setError), [token])
  useEffect(() => { load() }, [load])
  // Status berubah saat Nabila mencatat bayar: muat ulang tiap menit selama pesanan belum final
  useEffect(() => {
    if (!o || ['selesai', 'dibatalkan'].includes(o.status)) return
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [o, load])
  const sisaWaktu = useSisa(o?.status === 'menunggu_pembayaran' && o.pay_status === 'belum_bayar' ? o.pay_deadline_at : null)

  if (error?.status === 404) return <NotFound token />
  if (error && !o) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-krem p-6 text-center font-sans text-ungu-gelap">
        <div role="alert">
          <p className="text-lg font-bold">Status pesanan belum bisa dimuat.</p>
          <p className="text-sm text-abu">{error.message}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button type="button" onClick={load} className="rounded-[10px] bg-ungu px-5 py-3 font-bold text-white">Coba lagi</button>
            <Link to="/" className="rounded-[10px] bg-krem-field px-5 py-3 font-bold">Ke beranda</Link>
          </div>
        </div>
      </div>
    )
  }
  if (!o) return <p role="status" className="min-h-screen bg-krem p-10 text-center font-sans font-semibold text-abu">Memuat status pesanan…</p>

  const t = o.totals
  const dikonfirmasi = !['menunggu_konfirmasi', 'dibatalkan'].includes(o.status)
  const tagih = dikonfirmasi && t.balance_due > 0 && o.payment_info
  const pi = o.payment_info || {}
  const antar = o.deliveries.filter((d) => d.method === 'antar_nabila')
  const tanggalKirim = o.deliveries.map((d) => labelTanggal(d.delivery_date).panjang).join(', ')
  // Permintaan batal hanya selama pesanan belum selesai/dibatalkan dan nomor WA penjual tersedia
  const bisaBatal = o.wa_link && ['menunggu_konfirmasi', 'menunggu_pembayaran', 'diproses'].includes(o.status)
  const rekening = (pi.bank_account_number || '').replace(/(\d{4})(?=\d)/g, '$1 ')

  const pesan = {
    menunggu_konfirmasi: 'Penjual sedang mengecek pesananmu. Ongkir dan tagihan dikirim lewat WhatsApp, biasanya 1–2 jam.',
    diproses: t.balance_due > 0 ? null : 'Pembayaran sudah tercatat. Pesananmu sedang disiapkan.',
    selesai: 'Pesanan selesai. Terima kasih sudah pesan di Macyourmoo!',
    dibatalkan: t.refund_due > 0 ? `Pesanan dibatalkan. Dana ${rupiah(t.refund_due)} akan dikembalikan penjual lewat transfer.` : 'Pesanan ini dibatalkan. Hubungi Macyourmoo bila ada pertanyaan.',
  }[o.status]

  const rincian = (
    <section className="flex flex-col rounded-[20px] bg-white p-5 lg:p-7" aria-labelledby="judul-rincian">
      <h2 id="judul-rincian" className="text-lg font-bold lg:text-[19px]">Rincian {dikonfirmasi ? 'tagihan' : 'pesanan'}</h2>
      <dl className="mt-3 flex flex-col gap-2.5 text-[15px]">
        {o.items.map((it) => (
          <div key={it.id} className="flex justify-between gap-4">
            <dt className="text-abu">{it.name} ×{it.qty}{it.options.length > 0 && ` · ${opsiLabel(it)}`}{it.note && <span className="block text-xs">“{it.note}”</span>}</dt>
            <dd className="shrink-0 font-bold">{rupiah(it.line_total)}</dd>
          </div>
        ))}
        {antar.map((d) => (
          <div key={d.id} className="flex justify-between gap-4">
            <dt className="text-abu">Ongkir · Antar ke alamat{antar.length > 1 && ` (${labelTanggal(d.delivery_date).panjang})`}</dt>
            <dd className="shrink-0 font-bold">{t.shipping_pending ? 'menunggu konfirmasi' : rupiah(d.shipping_fee)}</dd>
          </div>
        ))}
        {t.discount > 0 && <div className="flex justify-between"><dt className="text-abu">Diskon</dt><dd className="font-bold">−{rupiah(t.discount)}</dd></div>}
        {t.paid_net > 0 && <div className="flex justify-between"><dt className="text-abu">Sudah dibayar</dt><dd className="font-bold">−{rupiah(t.paid_net)}</dd></div>}
      </dl>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-abu">{!dikonfirmasi ? (t.shipping_pending ? 'Subtotal, belum termasuk ongkir' : 'Estimasi total') : t.paid_net > 0 ? 'Sisa tagihan' : 'Total tagihan'}</p>
          <p className="text-[34px] font-extrabold leading-tight text-ungu lg:text-[40px]">{rupiah(dikonfirmasi ? t.balance_due : t.grand_total)}</p>
        </div>
        {tagih && <Salin text={String(t.balance_due)} label="Salin nominal" className="flex h-10 items-center gap-2 rounded-[10px] bg-krem-field px-4 text-sm font-bold" />}
      </div>
      {sisaWaktu && (
        <p className={`mt-4 flex items-start gap-3 rounded-[14px] px-4 py-3 lg:mt-auto ${sisaWaktu === 'lewat' ? 'bg-[#fde8e8]' : 'bg-krem-field'}`} role="timer">
          <Svg d={I.jam} className="mt-0.5 size-5 shrink-0 text-[#d97706]" />
          <span>
            <span className="block text-[15px] font-bold">
              {sisaWaktu === 'lewat' ? 'Batas bayar sudah lewat' : `Bayar sebelum ${jam.format(new Date(o.pay_deadline_at))} WIB · sisa ${sisaWaktu}`}
            </span>
            <span className="block text-xs font-medium text-abu">{sisaWaktu === 'lewat' ? 'Hubungi Macyourmoo lewat WhatsApp sebelum membayar' : 'Lewat batas 4 jam, penjual bisa membatalkan pesanan'}</span>
          </span>
        </p>
      )}
    </section>
  )

  // Pesan WA otomatis: belum dikonfirmasi = kabari penjual bahwa sudah pesan; ada tagihan = kirim bukti bayar
  const linkStatus = `${window.location.origin}/s/${o.public_token}`
  const teksWa = o.status === 'menunggu_konfirmasi'
    ? pesanWa(
      'Halo Kak, saya sudah pesan di Macyourmoo.',
      [`Kode pesanan: ${o.order_code}`, `Tanggal kirim: ${tanggalKirim}`],
      ['Pesanan:', ...o.items.map((it) => `- ${it.name} ×${it.qty}`)],
      'Mohon dikonfirmasi ya, terima kasih!',
      ['Status pesanan:', linkStatus],
    )
    : tagih
      ? pesanWa(
        'Halo Kak, saya sudah membayar pesanan Macyourmoo.',
        [`Kode pesanan: ${o.order_code}`, `Tagihan: ${rupiah(t.balance_due)}`],
        'Berikut bukti pembayarannya, mohon dicek ya. Terima kasih!',
        ['Status pesanan:', linkStatus],
      )
      : pesanWa(
        'Halo Kak, saya mau tanya tentang pesanan Macyourmoo.',
        `Kode pesanan: ${o.order_code}`,
        ['Status pesanan:', linkStatus],
      )
  const wa = o.wa_link && (
    <a href={waDengan(o.wa_link, teksWa)} target="_blank" rel="noopener" className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[10px] bg-ungu text-[15px] font-bold text-white">
      <Svg d={I.chat} className="size-5" />{tagih ? 'Kirim Bukti via WA' : 'Hubungi Macyourmoo via WA'}
    </a>
  )

  // Permintaan batal: di desktop menumpang di kartu WA kolom kanan; di HP kartu sendiri di bawah rincian
  const ketBatal = t.paid_net > 0 ? 'Sudah bayar: pembatalan dan pengembalian dana dikonfirmasi dulu lewat chat dengan penjual.' : 'Kirim permintaan ke penjual lewat WhatsApp.'
  const tombolBatal = (
    <button type="button" onClick={() => setMintaBatal(true)}
      className="h-11 shrink-0 rounded-[10px] bg-[#fde8e8] px-5 text-sm font-bold text-[#b91c1c] transition-colors hover:bg-[#fbd5d5]">
      Minta pembatalan
    </button>
  )
  const batalDesktop = bisaBatal && (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-krem-field pt-5">
      <p className="min-w-[180px] flex-1 text-[13px] font-medium text-abu">
        <span className="block text-sm font-bold text-ungu-gelap">Ingin membatalkan pesanan?</span>{ketBatal}
      </p>
      {tombolBatal}
    </div>
  )

  return (
    <div className={`min-h-screen bg-krem font-sans text-ungu-gelap ${wa ? 'pb-[96px] lg:pb-0' : ''}`}>
      <div className="hidden lg:block">
        {/* Tombol kanan = Tanya MooBot (pembeli di sini sudah memesan; pertanyaan lebih berguna daripada pesan lagi) */}
        <Navbar />
      </div>
      <header className="flex items-center gap-4 px-5 pb-2 pt-5 lg:hidden">
        <Link to="/" aria-label="Ke beranda"><Svg d={I.kembali} className="size-6" /></Link>
        <span className="text-xl font-bold">Status & Tagihan</span>
      </header>

      <main className="mx-auto flex max-w-[1312px] flex-col gap-4 px-4 py-4 lg:gap-5 lg:px-16 lg:py-10">
        <div className="hidden items-end justify-between gap-4 lg:flex">
          <div>
            <h1 className="text-[40px] font-extrabold leading-tight">Status & Tagihan</h1>
            <p className="mt-1 text-base font-medium text-abu">{o.order_code} · Kirim {tanggalKirim}</p>
          </div>
          <Badge status={o.status} />
        </div>

        <section className="rounded-[20px] bg-white p-5 lg:px-6 lg:py-5 xl:flex xl:items-center" aria-label="Perjalanan pesanan">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 lg:hidden">
            <h1 className="text-lg font-extrabold text-ungu">{o.order_code}</h1>
            <Badge status={o.status} />
          </div>
          <Langkah o={o} />
        </section>

        {o.review && (
          <Link to={`/ulasan/${o.public_token}`} className="flex items-center justify-between gap-3 rounded-[14px] bg-kuning px-4 py-3.5 text-[15px] font-bold">
            Pesanan selesai? Tulis ulasan
            <span aria-hidden="true">→</span>
          </Link>
        )}
        {pesan && <p role="status" className="flex items-start gap-2.5 rounded-[14px] bg-ungu-gelap px-4 py-3.5 text-sm font-semibold text-white"><Svg d={I.info} className="mt-px size-5 shrink-0 text-kuning" />{pesan}</p>}

        {tagih ? (
          <div className="grid gap-4 lg:grid-cols-[592fr_340fr_340fr] lg:gap-5">
            {rincian}
            {pi.qris_image_url ? (
              <section className="flex flex-col items-center rounded-[20px] bg-white p-5 lg:p-7" aria-labelledby="judul-qris">
                <h2 id="judul-qris" className="self-start text-lg font-bold lg:self-center lg:text-[19px]">Scan QRIS</h2>
                <img src={pi.qris_image_url} alt="QRIS Macyourmoo" className="mt-5 w-full max-w-[240px] rounded-lg" />
                <p className="mt-5 hidden text-sm font-bold lg:block">QRIS statis Macyourmoo</p>
                <p className="mt-4 flex items-start gap-2 self-stretch rounded-[12px] bg-krem-field px-3 py-2.5 text-[13px] font-semibold lg:mt-3">
                  <Svg d={I.info} className="mt-px size-4 shrink-0 text-ungu" />Masukkan nominal {rupiah(t.balance_due)} secara manual saat membayar
                </p>
              </section>
            ) : <div className="hidden lg:block" />}
            <div className="flex flex-col gap-4 lg:gap-5">
              {pi.bank_account_number && (
                <section className="rounded-[20px] bg-ungu-gelap p-5 text-white lg:p-7" aria-labelledby="judul-bank">
                  <h2 id="judul-bank" className="text-sm font-semibold text-abu-label lg:text-[19px] lg:font-bold lg:text-white">Transfer Bank</h2>
                  <p className="mt-2 hidden text-sm font-extrabold text-kuning lg:block">{pi.bank_name}</p>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-2xl font-extrabold lg:text-[30px]"><span className="lg:hidden">{pi.bank_name} </span>{rekening}</p>
                      {pi.bank_account_holder && <p className="text-[13px] font-medium text-abu-label">a.n. {pi.bank_account_holder}</p>}
                    </div>
                    <Salin text={pi.bank_account_number} label="Salin nomor" iconOnly
                      className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-kuning text-ungu-gelap lg:hidden" />
                  </div>
                  <Salin text={pi.bank_account_number} label="Salin nomor" className="mt-4 hidden h-10 items-center gap-2 rounded-[10px] bg-kuning px-4 text-sm font-bold text-ungu-gelap lg:inline-flex" />
                </section>
              )}
              <section className="hidden flex-1 flex-col rounded-[20px] bg-white p-6 lg:flex" aria-labelledby="judul-sudah">
                <h2 id="judul-sudah" className="text-[19px] font-bold">Sudah bayar?</h2>
                <p className="mt-2 text-sm font-medium text-abu">{o.status === 'diproses' ? 'Kirim bukti pelunasan ke Macyourmoo. Sisa tagihan berkurang setelah dicek' : 'Kirim bukti transfer ke Macyourmoo. Status berubah jadi Diproses setelah dicek'}</p>
                <div className="mt-auto pt-6">{wa}</div>
                {batalDesktop}
              </section>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[592fr_700fr] lg:gap-5">
            {rincian}
            {wa && <div className="hidden self-start rounded-[20px] bg-white p-6 lg:block"><p className="mb-4 text-sm font-medium text-abu">Ada pertanyaan tentang pesanan ini? Sebutkan kode {o.order_code}.</p>{wa}{batalDesktop}</div>}
          </div>
        )}

        {bisaBatal && (
          <section className="flex flex-col gap-3 rounded-[20px] bg-white p-5 lg:hidden" aria-labelledby="judul-ingin-batal">
            <div>
              <h2 id="judul-ingin-batal" className="text-[15px] font-bold">Ingin membatalkan pesanan?</h2>
              <p className="text-[13px] font-medium text-abu">{ketBatal}</p>
            </div>
            {tombolBatal}
          </section>
        )}
      </main>
      {mintaBatal && <MintaBatal o={o} tanggalKirim={tanggalKirim} onClose={() => setMintaBatal(false)} />}

      {/* Tombol WA tetap di bawah layar HP */}
      {wa && <div className="fixed inset-x-0 bottom-0 z-40 bg-white px-4 py-4 shadow-[0_-8px_24px_rgba(30,5,77,0.08)] lg:hidden">{wa}</div>}
    </div>
  )
}
