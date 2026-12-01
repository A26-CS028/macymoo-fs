import { useRef, useState } from 'react'
import Modal from './Modal'
import Ikon from './Ikon'
import Button, { kelasTombol } from '../ui/Button'

// Panduan Dasbor Macyourmoo (Figma: Modal Panduan Dasbor / Mobile — Panduan dasbor).
// File statis di public/panduan (dimuat hanya saat diputar/dibuka). Waktu bab sama dengan isi video.
const VIDEO = '/panduan/video-panduan-macyourmoo.mp4'
const POSTER = '/panduan/video-panduan-poster.jpg'
const PDF = '/panduan/buku-panduan-macyourmoo.pdf'
const BAB = [
  ['Kenalan', 8], ['Sisi pelanggan', 48], ['Masuk & akun', 507], ['Dashboard', 716], ['Pesanan Masuk', 781],
  ['Mengurus pesanan', 837], ['Daftar Masak', 1056], ['MacLab', 1096], ['Menu & harga', 1180],
  ['Bank, QRIS & tutup', 1232], ['Moderasi', 1265], ['Rekap', 1297], ['Rutinitas', 1325],
]
const menit = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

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
  // Bab yang sedang diputar ditandai di daftar bab
  const ikutBab = () => {
    const t = video.current?.currentTime ?? 0
    setAktif([...BAB].reverse().find(([, s]) => t >= s)?.[1] ?? null)
  }

  return (
    <Modal title="Panduan Dasbor Macyourmoo" subtitle="Video tur lengkap & buku saku PDF operasional" onClose={onClose} titleId="judul-panduan" width="lg:w-[880px]">
      <video ref={video} src={VIDEO} poster={POSTER} controls preload="none" playsInline onTimeUpdate={ikutBab}
        className="aspect-video w-full rounded-[20px] bg-ungu-gelap" aria-label="Video tur dasbor Macyourmoo, 22 menit, tanpa suara">
        Browser ini tidak bisa memutar video. <a href={VIDEO}>Unduh videonya</a>.
      </video>

      <p className="mt-4 text-[13px] font-bold text-abu">Lompat ke bab · video tanpa suara, penjelasan ada di layar</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {BAB.map(([judul, s]) => (
          <li key={s}>
            <button type="button" onClick={() => lompat(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${aktif === s ? 'bg-ungu text-white' : 'bg-krem-field text-ungu-gelap hover:bg-[#ece4d6]'}`}>
              {judul} <span className={aktif === s ? 'text-white/70' : 'text-abu'}>{menit(s)}</span>
            </button>
          </li>
        ))}
      </ul>

      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        <li>
          <a href={PDF} target="_blank" rel="noopener" className="block h-full rounded-[16px] bg-krem-field p-4 transition-colors hover:bg-[#ece4d6]">
            <Ikon d="dokumen" className="size-6 text-ungu" />
            <p className="mt-3 font-bold">Buku Saku Operasional</p>
            <p className="text-sm font-medium text-abu">PDF · 76 halaman · buka</p>
          </a>
        </li>
        {[['Konfirmasi & Tagihan', 837, 'Bab 6'], ['Daftar Masak & MooLabel', 1056, 'Bab 7']].map(([judul, s, bab]) => (
          <li key={judul}>
            <button type="button" onClick={() => lompat(s)} className="h-full w-full rounded-[16px] bg-krem-field p-4 text-left transition-colors hover:bg-[#ece4d6]">
              <Ikon d="putar" className="size-6 text-ungu" />
              <p className="mt-3 font-bold">{judul}</p>
              <p className="text-sm font-medium text-abu">Video · {bab} · mulai {menit(s)}</p>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button varian="sekunder" onClick={onClose}>Tutup</Button>
        <a href={PDF} download className={kelasTombol()}><Ikon d="unduh" />Unduh Buku Saku PDF</a>
      </div>
    </Modal>
  )
}
