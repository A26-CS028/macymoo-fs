import { useState } from 'react'
import Modal from './Modal'
import Button from '../ui/Button'
import macBites from '../../assets/menu/mac-bites.webp'

// Konfirmasi sebelum keluar supaya salah klik tidak membuat Nabila harus masuk ulang.
// Esc, klik latar, atau "Tetap di sini" = batal.
export default function KonfirmasiKeluar({ username, onBatal, onKeluar }) {
  const [keluar, setKeluar] = useState(false)
  return (
    <Modal onClose={onBatal} hideHeader titleId="judul-keluar" width="lg:w-[440px]">
      <div className="flex flex-col items-center text-center">
        <div className="relative mt-2 flex size-28 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-kuning/30 [animation-duration:2.4s]" aria-hidden="true" />
          <span className="absolute inset-2 rounded-full bg-kuning" aria-hidden="true" />
          <img src={macBites} alt="" className="relative size-24 -rotate-12 object-contain drop-shadow-[0_10px_12px_rgba(30,5,77,0.3)]" />
        </div>
        <h2 id="judul-keluar" className="mt-4 font-lilita text-[34px] leading-tight text-ungu-gelap">Mau keluar dulu?</h2>
        <p className="mt-2 text-[15px] font-medium text-abu">
          Pesanan dan pengaturan tetap aman. Untuk masuk lagi, <b className="text-ungu-gelap">{username}</b> perlu mengisi username dan kata sandi.
        </p>
        <div className="mt-6 grid w-full grid-cols-2 gap-3">
          <Button varian="sekunder" onClick={onBatal}>Tetap di sini</Button>
          <Button varian="bahaya" memuat={keluar} teksMemuat="Keluar…" onClick={() => { setKeluar(true); onKeluar() }}>Ya, keluar</Button>
        </div>
      </div>
    </Modal>
  )
}
