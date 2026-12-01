import { test } from 'node:test'
import assert from 'node:assert/strict'
import { simpanPesanan, pesananTersimpan, lupakanPesanan } from './pesananku.js'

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
