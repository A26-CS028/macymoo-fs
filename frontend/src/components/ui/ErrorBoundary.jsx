import { Component } from 'react'

// Halaman dimuat terpisah (React.lazy). Bila file JS gagal diunduh (sinyal putus, atau versi lama
// setelah deploy baru), tampilkan pesan + tombol muat ulang, bukan layar kosong.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-krem px-6 text-center font-sans text-ungu-gelap">
        <p className="text-xl font-extrabold">Halaman gagal dimuat</p>
        <p className="max-w-[320px] text-sm font-medium text-abu">Periksa koneksi internet, lalu muat ulang halaman.</p>
        <button type="button" onClick={() => window.location.reload()}
          className="h-[52px] rounded-[10px] bg-ungu px-7 text-base font-bold text-white">
          Muat ulang
        </button>
      </div>
    )
  }
}
