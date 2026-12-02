import logo from '../assets/landing/logo-kecil.webp'
import { INSTAGRAM, INSTAGRAM_URL } from '../utils/kontak'

export default function Footer() {
  return (
    <footer data-nav="ungu" className="bg-ungu-gelap px-5 pb-8 pt-7 text-white lg:flex lg:h-[116px] lg:items-center lg:justify-between lg:px-16 lg:py-0">
      <a href="/" className="flex items-center gap-2.5">
        <img src={logo} alt="" className="h-[30px] w-[37px] object-contain lg:h-9 lg:w-[45px]" />
        <span className="text-[17px] font-extrabold lg:text-xl">Macyourmoo</span>
      </a>
      <nav aria-label="Tautan kaki" className="mt-4 flex flex-wrap gap-x-4 gap-y-6 text-[13px] font-semibold lg:mt-0 lg:gap-x-[29px] lg:text-sm">
        <a href="/aturan" className="tap">Aturan Pemesanan</a>
        <a href="/privasi" className="tap">Kebijakan Privasi</a>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="tap basis-full lg:basis-auto">
          Instagram @{INSTAGRAM}
        </a>
      </nav>
      <p className="mt-4 text-xs text-abu-label lg:mt-0 lg:text-[13px]">© 2026 Macyourmoo</p>
    </footer>
  )
}
