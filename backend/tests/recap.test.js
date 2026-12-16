const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { buildRecap, buildRecapWorkbook, mondayOf, BUCKET_SQL } = require('../src/services/recap');

test('mondayOf: Senin tetap, Minggu mundur ke Senin sebelumnya', () => {
  assert.equal(mondayOf('2026-11-23'), '2026-11-23'); // Senin
  assert.equal(mondayOf('2026-11-26'), '2026-11-23'); // Kamis
  assert.equal(mondayOf('2026-11-29'), '2026-11-23'); // Minggu
  assert.equal(mondayOf('2026-12-01'), '2026-11-30'); // Selasa, lintas bulan
});

test('harian: semua tanggal ada (nol bila kosong), angka string dari pg jadi number', () => {
  const r = buildRecap({
    period: 'daily', from: '2026-11-27', to: '2026-11-29',
    deliveryRows: [{ period_start: '2026-11-27', subtotal: '270000', shipping_total: '40000' }],
    orderRows: [{ period_start: '2026-11-27', orders_count: '1', discount_total: '0', paid_net: '30000', outstanding: '280000', unbilled: '120000' }],
  });
  assert.deepEqual(r.rows.map((x) => x.period_start), ['2026-11-27', '2026-11-28', '2026-11-29']);
  assert.deepEqual(r.rows[0], { period_start: '2026-11-27', period_end: '2026-11-27', orders_count: 1, subtotal: 270000, shipping_total: 40000, discount_total: 0, paid_net: 30000, outstanding: 280000, unbilled: 120000 });
  assert.deepEqual(r.rows[1], { period_start: '2026-11-28', period_end: '2026-11-28', orders_count: 0, subtotal: 0, shipping_total: 0, discount_total: 0, paid_net: 0, outstanding: 0, unbilled: 0 });
  assert.equal(r.period, 'daily');
});

test('mingguan: mulai dari Senin minggu "from", akhir Minggu, lintas bulan', () => {
  const r = buildRecap({
    period: 'weekly', from: '2026-11-26', to: '2026-12-06',
    deliveryRows: [{ period_start: '2026-11-30', subtotal: '100000', shipping_total: '20000' }],
    orderRows: [],
  });
  assert.deepEqual(r.rows.map((x) => [x.period_start, x.period_end]), [['2026-11-23', '2026-11-29'], ['2026-11-30', '2026-12-06']]);
  assert.equal(r.rows[1].subtotal, 100000);
  assert.equal(r.rows[0].subtotal, 0);
});

test('mingguan: "to" hari Senin membuka minggu baru; "from" = "to" tetap satu baris', () => {
  assert.equal(buildRecap({ period: 'weekly', from: '2026-11-23', to: '2026-11-30', deliveryRows: [], orderRows: [] }).rows.length, 2);
  assert.equal(buildRecap({ period: 'weekly', from: '2026-11-29', to: '2026-11-29', deliveryRows: [], orderRows: [] }).rows.length, 1);
});

test('ekspresi pengelompokan mingguan memakai ISODOW (Senin = 1), harian apa adanya', () => {
  assert.equal(BUCKET_SQL.daily('delivery_date'), 'delivery_date');
  assert.match(BUCKET_SQL.weekly('delivery_date'), /ISODOW FROM delivery_date\)::int - 1/);
});

const bukaExcel = async (period, from, to) => {
  const recap = buildRecap({
    period, from, to,
    deliveryRows: [{ period_start: from, subtotal: '270000', shipping_total: '40000' }],
    orderRows: [{ period_start: from, orders_count: '1', discount_total: '0', paid_net: '0', outstanding: '310000', unbilled: '50000' }],
  });
  const buf = await buildRecapWorkbook(recap);
  assert.equal(buf.subarray(0, 2).toString(), 'PK');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  assert.deepEqual(wb.worksheets.map((s) => s.name), ['Rekap']);
  return wb.getWorksheet('Rekap');
};
const isi = (ws, r) => ws.getRow(r).values.slice(1);
const tgl = (ymd) => new Date(`${ymd}T00:00:00Z`);

test('Excel: kop berlogo, judul kolom baris 5, data angka asli mulai baris 6, tanpa kolom data pribadi', async () => {
  const ws = await bukaExcel('daily', '2026-11-27', '2026-11-28');
  assert.equal(ws.getCell('B2').value, 'Rekap Penjualan Harian');
  assert.equal(ws.getCell('B3').value, 'Periode 27 Nov 2026 – 28 Nov 2026');
  assert.equal(ws.getImages().length, 1);
  const head = isi(ws, 5);
  assert.deepEqual(head, ['Periode mulai', 'Periode selesai', 'Jumlah pesanan', 'Omzet (subtotal)', 'Ongkir', 'Diskon', 'Dibayar bersih', 'Tagihan belum terbayar', 'Belum ditagih']);
  assert.ok(!head.some((h) => /nama|hp|telepon|alamat|kode/i.test(h)));
  assert.equal(ws.getCell('A5').fill.fgColor.argb, 'FF4D00C9');
  assert.deepEqual(isi(ws, 6), [tgl('2026-11-27'), tgl('2026-11-27'), 1, 270000, 40000, 0, 0, 310000, 50000]);
  assert.equal(typeof ws.getCell('D6').value, 'number'); // bukan rumus, bukan teks
});

test('Excel: baris Total dan Ringkasan memakai rumus dengan hasil tersimpan', async () => {
  const ws = await bukaExcel('daily', '2026-11-27', '2026-11-28'); // data baris 6-7, total baris 8
  assert.equal(ws.getCell('A8').value, 'Total');
  assert.deepEqual(ws.getCell('D8').value, { formula: 'SUM(D6:D7)', result: 270000 });
  assert.deepEqual(ws.getCell('I8').value, { formula: 'SUM(I6:I7)', result: 50000 });
  assert.equal(ws.getCell('A10').value, 'Ringkasan');
  assert.equal(ws.getCell('B11').value, 'Total omzet (subtotal)');
  assert.deepEqual(ws.getCell('D11').value, { formula: 'D8', result: 270000 });
});

test('Excel mingguan: judul dan periode mengikuti baris pertama dan terakhir', async () => {
  const ws = await bukaExcel('weekly', '2026-11-30', '2026-12-09');
  assert.equal(ws.getCell('B2').value, 'Rekap Penjualan Mingguan');
  assert.equal(ws.getCell('B3').value, 'Periode 30 Nov 2026 – 13 Des 2026');
});
