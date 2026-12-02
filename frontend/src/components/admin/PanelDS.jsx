import { Memuat } from '../ui/Spinner'
import { rupiah } from '../../utils/format'
import { labelTanggal } from '../../utils/date'

// Panel DS Q1–Q5 di Rekap. Data dari GET /admin/recap/insights; rumus dari tim Data Science
// (macymoo-ds: docs/business_questions.md, notebook 02 dan 03).
const angka = (n) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 1 })
const pct = (n) => `${angka(n)}%`
const SINGKAT = { Senin: 'S', Selasa: 'S', Rabu: 'R', Kamis: 'K', Jumat: 'J', Sabtu: 'S', Minggu: 'M' }

export function Kartu({ q, judul, children, className = '' }) {
  return (
    <section className={`rounded-[20px] bg-white p-5 lg:p-6 ${className}`} aria-label={judul}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold">{judul}</h2>
        {q && <span className="shrink-0 text-xs font-bold text-ungu">{q}</span>}
      </div>
      {children}
    </section>
  )
}

const Kosong = ({ children }) => <p className="mt-3 rounded-[10px] bg-krem-field px-3 py-2 text-xs font-semibold text-abu">{children}</p>
const Bar = ({ persen, warna = 'bg-ungu' }) => (
  <span className="mt-1.5 block h-3 overflow-hidden rounded-full bg-krem-field">
    <span className={`block h-full rounded-full ${warna}`} style={{ width: `${Math.min(100, Math.max(0, persen))}%` }} />
  </span>
)
const Alasan = ({ daftar }) => daftar.length > 0 && (
  <ul className="mt-1 text-xs font-medium text-abu">
    {daftar.map((a) => <li key={a.reason} className="truncate">{a.reason} · {a.count}</li>)}
  </ul>
)

function Q1({ d }) {
  const baris = [...d.menus, ...(d.other.qty ? [{ menu_id: 'lain', name: 'Lainnya', ...d.other }] : [])]
  return (
    <Kartu q="DS Q1" judul="Menu mana yang menyumbang omzet terbesar?">
      {d.total_revenue === 0 ? <Kosong>Belum ada pesanan Diproses atau Selesai di rentang ini</Kosong> : (
        <ul className="mt-3 flex flex-col gap-3">
          {baris.map((m) => (
            <li key={m.menu_id}>
              <p className="flex justify-between gap-2 text-sm font-bold">{m.name}
                <span className="whitespace-nowrap font-medium text-abu">{rupiah(m.revenue)} · {pct(m.share)}</span></p>
              <Bar persen={m.share} warna={m.menu_id === 'lain' ? 'bg-abu-label' : 'bg-ungu'} />
              <p className="mt-1 text-xs font-medium text-abu">{m.qty} porsi</p>
            </li>
          ))}
        </ul>
      )}
    </Kartu>
  )
}

function Q2({ d }) {
  const maks = Math.max(0, ...d.weekdays.map((w) => w.average))
  return (
    <Kartu q="DS Q2" judul="Hari apa paling padat?">
      {d.total_portions === 0 ? <Kosong>Belum ada porsi yang dimasak di rentang ini</Kosong> : (
        <>
          <p className="mt-1 text-[13px] font-medium text-abu">Rata-rata porsi per hari kirim</p>
          <div className="mt-4 flex h-[160px] items-end justify-between gap-2 px-1">
            {d.weekdays.map((w) => (
              <div key={w.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${w.day}: rata-rata ${angka(w.average)} porsi (${w.total} porsi dari ${w.days} hari)`}>
                <span className="text-[11px] font-bold">{angka(w.average)}</span>
                <span className={`w-full max-w-8 rounded-full ${w.day === d.busiest_day ? 'bg-ungu' : 'bg-abu-label'}`} style={{ height: `${maks ? Math.max(4, (w.average / maks) * 100) : 4}%` }} />
                <span className="text-xs font-semibold text-abu">{SINGKAT[w.day]}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm font-semibold">Terpadat: {d.busiest_day} ({angka(maks)} porsi)</p>
          {d.peak_date && <p className="text-xs font-medium text-abu">Puncak {labelTanggal(d.peak_date.date).panjang}: {d.peak_date.portions} porsi · total {d.total_portions} porsi</p>}
        </>
      )}
    </Kartu>
  )
}

function Q3({ d }) {
  const stat = [
    ['Diundur', d.rescheduled.orders, d.rescheduled.share, `dari ${d.orders} pesanan`, d.rescheduled.reasons, 'text-ungu'],
    ['Dibatalkan', d.cancelled.orders, d.cancelled.share, `dari ${d.orders} pesanan`, d.cancelled.reasons, 'text-[#b91c1c]'],
    ['Lewat batas bayar', d.overdue.orders, d.overdue.share, `dari ${d.overdue.billed} tagihan bayar di muka`, [], 'text-kuning-tua'],
  ]
  return (
    <Kartu q="DS Q3" judul="Berapa pesanan diundur, dibatalkan, atau lewat batas bayar?">
      {d.orders === 0 ? <Kosong>Belum ada pesanan di rentang ini</Kosong> : (
        <dl className="mt-3 flex flex-col gap-3">
          {stat.map(([judul, n, p, sub, alasan, warna]) => (
            <div key={judul}>
              <dt className="text-sm font-semibold">{judul}</dt>
              <dd><span className={`text-[26px] font-extrabold leading-tight ${warna}`}>{n}</span>
                <span className="ml-2 text-xs font-medium text-abu">{pct(p)} {sub}</span>
                <Alasan daftar={alasan} /></dd>
            </div>
          ))}
        </dl>
      )}
    </Kartu>
  )
}

function Q4({ d }) {
  return (
    <Kartu q="DS Q4" judul="Berapa tagihan sudah dikirim tetapi belum dibayar?">
      {d.orders === 0 ? <Kosong>Tidak ada tagihan terbuka di rentang ini</Kosong> : (
        <>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-3"><span className="text-[32px] font-extrabold leading-none text-ungu">{rupiah(d.outstanding)}</span>
            <span className="text-sm font-medium text-abu">{d.orders} pesanan Belum Bayar atau DP · tertua {angka(d.oldest_days)} hari</span></p>
          <ul className="mt-4 flex flex-col gap-2">
            {d.ages.map((a) => (
              <li key={a.label}>
                <p className="flex justify-between text-sm font-semibold">{a.label}<span className="font-medium text-abu">{a.orders} · {rupiah(a.outstanding)}</span></p>
                <Bar persen={d.outstanding ? (a.outstanding / d.outstanding) * 100 : 0} warna={a.label === '> 7 hari' ? 'bg-[#b91c1c]' : 'bg-ungu'} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs font-medium text-abu">Umur dihitung dari waktu Kirim Tagihan.</p>
        </>
      )}
    </Kartu>
  )
}

function Q5({ d }) {
  return (
    <Kartu q="DS Q5" judul="Opsi kustom apa yang paling sering diminta?">
      {d.menu_items === 0 ? <Kosong>Belum ada menu yang dimasak di rentang ini</Kosong> : (
        <>
          <p className="mt-1 text-[13px] font-medium text-abu">{pct(d.custom_share)} item menu memakai opsi kustom ({d.items_with_custom} dari {d.menu_items})</p>
          <ul className="mt-3 flex flex-col gap-2">
            {d.options.map((o) => (
              <li key={o.name}>
                <p className="flex justify-between text-sm font-semibold">{o.name}<span className="font-medium text-abu">{o.portions} porsi · {pct(o.share)} item</span></p>
                <Bar persen={o.share} />
              </li>
            ))}
          </ul>
          {d.spice.length > 0 && (
            <p className="mt-4 text-sm font-semibold">Tingkat pedas: <span className="font-medium text-abu">{d.spice.map((s) => `${s.name} ${pct(s.share)}`).join(' · ')} (per porsi)</span></p>
          )}
        </>
      )}
    </Kartu>
  )
}

export default function PanelDS({ data, error }) {
  if (error) return <p role="alert" className="mt-4 rounded-[14px] bg-kuning px-4 py-3 text-sm font-bold">Panel pertanyaan bisnis gagal dimuat: {error}</p>
  if (!data) return <Memuat>Memuat pertanyaan bisnis…</Memuat>
  return (
    <>
      <div className="mt-4 grid gap-4 lg:mt-5 lg:grid-cols-3 lg:gap-5">
        <Q1 d={data.menu_revenue} />
        <Q2 d={data.busiest_days} />
        <Q3 d={data.disruptions} />
      </div>
      <div className="mt-4 grid gap-4 lg:mt-5 lg:grid-cols-2 lg:gap-5">
        <Q4 d={data.open_bills} />
        <Q5 d={data.custom_options} />
      </div>
      <p className="mt-3 text-xs font-medium text-abu">
        Q1, Q2, Q5 menurut tanggal kirim; Q3, Q4 menurut tanggal kirim pertama pesanan. Rumus dari tim Data Science.
      </p>
    </>
  )
}
