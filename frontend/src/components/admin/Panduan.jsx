import { useRef, useState } from 'react'
import Modal from './Modal'
import Ikon from './Ikon'
import { kelasTombol } from '../ui/Button'

// Panduan Dasbor Macyourmoo: video tur (13 bab) + Buku Saku PDF, file statis di public/panduan
// (video baru diunduh saat diputar). Waktu bab sama dengan isi video.
const VIDEO = '/panduan/video-panduan-macyourmoo.mp4'
const POSTER = '/panduan/video-panduan-poster.jpg'
const PDF = '/panduan/buku-panduan-macyourmoo.pdf'
const SAMPUL = '/panduan/buku-panduan-sampul.jpg'
const BAB = [
  ['Kenalan dengan Macyourmoo', 8], ['Sisi pelanggan', 48], ['Masuk, lupa sandi & akun', 507], ['Dashboard', 716],
  ['Pesanan Masuk', 781], ['Mengurus satu pesanan', 837], ['Daftar Masak', 1056], ['MacLab', 1096],
  ['Kelola Menu & Harga', 1180], ['Bank, QRIS & tutup tanggal', 1232], ['Moderasi & privasi', 1265],
  ['Rekap Keuangan', 1297], ['Rutinitas harian', 1325],
]
const menit = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function BukuSaku() {
  return (
    <section aria-labelledby="judul-buku" className="flex gap-4 self-start rounded-[20px] bg-ungu-gelap p-4 text-white lg:flex-col lg:p-5">
      {/* Sampul buku miring, tegak saat disorot */}
      <a href={PDF} target="_blank" rel="noopener" aria-label="Baca Buku Saku Operasional (PDF)"
        className="group relative block w-[92px] shrink-0 self-start lg:mx-auto lg:w-[150px]">
        <span aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-2 rounded-[6px] bg-ungu" />
        <img src={SAMPUL} alt="" className="relative w-full -rotate-3 rounded-[6px] shadow-[0_14px_24px_rgba(0,0,0,0.4)] transition-transform duration-300 group-hover:rotate-0 group-hover:-translate-y-1" />
      </a>
      <div className="flex min-w-0 flex-1 flex-col lg:text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-kuning">Buku saku</p>
        <h3 id="judul-buku" className="mt-1 font-lilita text-[22px] leading-tight lg:text-[24px]">Panduan Operasional</h3>
        <p className="mt-1 text-xs font-medium text-abu-label">PDF · 76 halaman · 16 bab · ±14 MB</p>
        <div className="mt-3 flex flex-wrap gap-2 lg:mt-4 lg:flex-col">
          <a href={PDF} target="_blank" rel="noopener" className={`${kelasTombol('kuning', 'sm')} lg:h-10`}>
            <Ikon d="dokumen" className="size-4" />Baca sekarang
          </a>
          <a href={PDF} download className={`${kelasTombol('gelap', 'sm')} !bg-white/10 hover:!bg-white/20 lg:h-10`}>
            <Ikon d="unduh" className="size-4" />Unduh PDF
          </a>
        </div>
      </div>
    </section>
  )
}

export default function Panduan({ onClose }) {
  const video = useRef(null)
  const [aktif, setAktif] = useState(null)

  function lompat(detik) {
    const v = video.current
    if (!v) return
    v.currentTime = detik
    v.play().catch(() => {})
    v.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  // Bab yang sedang diputar ditandai di daftar
  const ikutBab = () => {
    const t = video.current?.currentTime ?? 0
    setAktif([...BAB].reverse().find(([, s]) => t >= s)?.[1] ?? null)
  }

  return (
    <Modal title="Panduan Dasbor Macyourmoo" subtitle="Tonton tur lengkapnya, atau baca buku sakunya kapan saja" onClose={onClose} titleId="judul-panduan" width="lg:w-[960px]" animasi>
      <div className="grid gap-4 lg:grid-cols-[1fr_230px] lg:gap-5">
        <div className="min-w-0">
          <video ref={video} src={VIDEO} poster={POSTER} controls preload="none" playsInline onTimeUpdate={ikutBab}
            className="aspect-video w-full rounded-[20px] bg-ungu-gelap" aria-label="Video tur dasbor Macyourmoo, 22 menit, tanpa suara">
            Browser ini tidak bisa memutar video. <a href={VIDEO}>Unduh videonya</a>.
          </video>
          <div className="mt-4 flex items-baseline justify-between gap-3">
            <h3 className="text-[15px] font-extrabold">Pilih bab</h3>
            <p className="text-xs font-medium text-abu">Tanpa suara · penjelasan ada di layar</p>
          </div>
          {/* Daftar bab: dua kolom di laptop, bisa digulir di HP */}
          <ol className="mt-2 grid max-h-[220px] gap-0.5 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2">
            {BAB.map(([judul, s], i) => {
              const on = aktif === s
              return (
                <li key={s}>
                  <button type="button" onClick={() => lompat(s)} aria-current={on || undefined}
                    className={`flex w-full items-center gap-3 rounded-[12px] px-2.5 py-1.5 text-left transition-colors ${on ? 'bg-ungu text-white' : 'hover:bg-krem-field'}`}>
                    <span className={`flex size-7 shrink-0 items-center justify-center rounded-full font-lilita text-sm ${on ? 'bg-kuning text-ungu-gelap' : 'bg-krem-field text-ungu'}`}>
                      {on ? <Ikon d="putar" fill="currentColor" className="size-3" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{judul}</span>
                    <span className={`shrink-0 text-xs font-semibold tabular-nums ${on ? 'text-white/75' : 'text-abu'}`}>{menit(s)}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
        <BukuSaku />
      </div>
    </Modal>
  )
}
