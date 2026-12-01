import { useState } from 'react'
import { pesananTersimpan, lupakanPesanan } from '../utils/pesananku'
import { labelTanggal, todayJakarta } from '../utils/date'

// Pita di bawah navbar: pesanan yang pernah dikirim dari perangkat ini, dengan tautan ke halaman status.
// Tidak tampil bila belum pernah memesan dari browser ini. Menempel di atas layar saat digulir supaya
// tetap terlihat; z-40 di bawah modal (z-50) dan toast (z-[60]).
export default function PesananTerakhir() {
  const [list, setList] = useState(() => pesananTersimpan(todayJakarta()))
  if (!list.length) return null

  function sembunyikan(token) {
    lupakanPesanan(token)
    setList((l) => l.filter((p) => p.token !== token))
  }

  return (
    <aside aria-label="Pesananmu" className="sticky top-0 z-40 bg-ungu-gelap text-white shadow-[0_4px_12px_rgba(30,5,77,0.15)]">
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
