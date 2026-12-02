import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { pesananTersimpan, lupakanPesanan, perbaruiTanggal, tanggalTerakhir } from '../utils/pesananku'
import { labelTanggal, todayJakarta } from '../utils/date'

// Pita di bawah navbar: pesanan yang pernah dikirim (atau statusnya pernah dibuka) dari perangkat ini,
// dengan tautan ke halaman status. Tidak tampil bila daftar kosong. Menempel di atas layar saat digulir
// supaya tetap terlihat; z-40 di bawah modal (z-50) dan toast (z-[60]).
// diBawahNavbar: menempel tepat di bawah navbar beranda yang juga menempel (tinggi 64px HP, 84px desktop)
export default function PesananTerakhir({ diBawahNavbar }) {
  const [list, setList] = useState(() => pesananTersimpan(todayJakarta()))

  // Tanggal di localStorage bisa basi bila penjual menjadwal ulang: cocokkan dengan server sekali
  // saat dimuat. 404 = pesanan sudah tidak ada (mis. dianonimkan), dibuang. Error lain diabaikan.
  useEffect(() => {
    let batal = false
    const awal = pesananTersimpan(todayJakarta())
    Promise.all(awal.map((p) => api(`/orders/status/${encodeURIComponent(p.token)}`)
      .then((d) => perbaruiTanggal(p.token, tanggalTerakhir(d)))
      .catch((err) => { if (err.status === 404) lupakanPesanan(p.token) })))
      .then(() => { if (!batal) setList(pesananTersimpan(todayJakarta())) })
    return () => { batal = true }
  }, [])

  if (!list.length) return null

  function sembunyikan(token) {
    lupakanPesanan(token)
    setList((l) => l.filter((p) => p.token !== token))
  }

  return (
    <aside aria-label="Pesananmu" className={`sticky top-0 z-40 ${diBawahNavbar ? 'top-16 lg:top-[84px]' : ''} bg-ungu-gelap text-white shadow-[0_4px_12px_rgba(30,5,77,0.15)]`}>
      <ul className="mx-auto flex max-w-[1440px] flex-col px-4 py-1.5 lg:px-16">
        {list.map((p) => (
          <li key={p.token} className="flex items-center gap-2.5 py-1.5 text-xs font-semibold sm:gap-3 sm:text-[13px] lg:text-sm">
            <span className="min-w-0 flex-1 truncate">
              Pesananmu <span className="font-extrabold text-kuning">{p.code}</span>
              <span className="text-white/70"> · <span className="hidden sm:inline">kirim </span>{labelTanggal(p.delivery_date).panjang}</span>
            </span>
            <a href={`/s/${p.token}`} className="tap shrink-0 font-bold underline underline-offset-2">Lihat status</a>
            <button type="button" onClick={() => sembunyikan(p.token)} aria-label={`Sembunyikan pesanan ${p.code}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-3.5" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
