import { test } from 'node:test'
import assert from 'node:assert/strict'
import { simpanPesanan, pesananTersimpan, lupakanPesanan, perbaruiTanggal, tanggalTerakhir } from './pesananku.js'

function memori() {
  const data = {}
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v } }
}
const order = (n) => ({ order_code: `MYM-${n}`, public_token: `tok${n}` })

test('pesanan terbaru di depan, maksimal 3, tanpa duplikat', () => {
  const s = memori()
  for (const n of [1, 2, 3, 4]) simpanPesanan(order(n), '2026-12-05', s)
  simpanPesanan(order(3), '2026-12-05', s)
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => p.code), ['MYM-3', 'MYM-4', 'MYM-2'])
})

test('dibuang setelah 7 hari lewat tanggal kirim', () => {
  const s = memori()
  simpanPesanan(order(1), '2026-12-01', s)
  assert.equal(pesananTersimpan('2026-12-08', s).length, 1)
  assert.equal(pesananTersimpan('2026-12-09', s).length, 0)
})

test('lupakan menghapus satu pesanan; data rusak atau storage tidak ada tidak error', () => {
  const s = memori()
  simpanPesanan(order(1), '2026-12-05', s)
  simpanPesanan(order(2), '2026-12-05', s)
  lupakanPesanan('tok1', s)
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => p.code), ['MYM-2'])

  s.setItem('mm-pesananku', '{rusak')
  assert.deepEqual(pesananTersimpan('2026-12-01', s), [])
  assert.deepEqual(pesananTersimpan('2026-12-01', null), [])
  simpanPesanan({}, '2026-12-05', s) // data tidak lengkap diabaikan
})

test('perbaruiTanggal mengikuti jadwal ulang tanpa mengubah urutan atau memunculkan yang disembunyikan', () => {
  const s = memori()
  simpanPesanan(order(1), '2026-12-05', s)
  simpanPesanan(order(2), '2026-12-05', s)
  perbaruiTanggal('tok1', '2026-12-09', s)
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => [p.code, p.delivery_date]), [['MYM-2', '2026-12-05'], ['MYM-1', '2026-12-09']])

  lupakanPesanan('tok2', s)
  perbaruiTanggal('tok2', '2026-12-10', s)
  perbaruiTanggal('tok1', undefined, s)
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => [p.code, p.delivery_date]), [['MYM-1', '2026-12-09']])
})

test('membuka halaman status menyimpan lagi pesanan yang disembunyikan, dengan tanggal pengiriman terakhir', () => {
  const s = memori()
  const status = { ...order(1), deliveries: [{ delivery_date: '2026-12-04' }, { delivery_date: '2026-12-11' }] }
  simpanPesanan(order(1), '2026-12-04', s)
  lupakanPesanan('tok1', s)
  simpanPesanan(status, tanggalTerakhir(status), s)
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => p.delivery_date), ['2026-12-11'])
  assert.equal(tanggalTerakhir({ deliveries: [] }), undefined)
  assert.equal(tanggalTerakhir(null), undefined)
})

test('isi storage yang diubah manual tetap dibatasi 3 pesanan', () => {
  const s = memori()
  s.setItem('mm-pesananku', JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ code: `MYM-${i}`, token: `tok${i}`, delivery_date: '2026-12-05' }))))
  assert.deepEqual(pesananTersimpan('2026-12-01', s).map((p) => p.code), ['MYM-0', 'MYM-1', 'MYM-2'])
  assert.equal(JSON.parse(s.getItem('mm-pesananku')).length, 3)
})
