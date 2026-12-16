// Rekap keuangan (hanya angka, tanpa data pribadi). Murni: tidak menyentuh database.
// Sumber angka (openapi RecapRow, pilihan b):
//   subtotal, shipping_total  <- recap_deliveries, dikelompokkan menurut delivery_date
//   orders_count, discount_total, paid_net, outstanding, unbilled <- recap_orders, menurut first_delivery_date
// exceljs dimuat saat ekspor diminta (lihat catatan di invoicePdf.js): gagal muat hanya merusak ekspor xlsx.

const path = require('path');

const DAY_MS = 86400000;
const toMs = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);
// Senin dari minggu tanggal itu (sama dengan ISODOW Postgres: Senin = 1)
const mondayOf = (ymd) => fromMs(toMs(ymd) - ((new Date(toMs(ymd)).getUTCDay() + 6) % 7) * DAY_MS);

// Ekspresi pengelompokan, dipakai route. Nama kolom tetap (bukan input pengguna).
const BUCKET_SQL = {
  daily: (col) => col,
  weekly: (col) => `(${col} - (EXTRACT(ISODOW FROM ${col})::int - 1))`,
};

const n = (v) => Number(v || 0);

/**
 * @param period 'daily' | 'weekly'
 * @param from, to  'YYYY-MM-DD'
 * @param deliveryRows  [{ period_start, subtotal, shipping_total }]   (dari recap_deliveries)
 * @param orderRows     [{ period_start, orders_count, discount_total, paid_net, outstanding, unbilled }] (dari recap_orders)
 * Semua periode dalam rentang selalu ada (nol bila kosong), supaya grafik tidak bolong.
 */
function buildRecap({ period, from, to, deliveryRows, orderRows }) {
  const byDelivery = new Map(deliveryRows.map((r) => [r.period_start, r]));
  const byOrder = new Map(orderRows.map((r) => [r.period_start, r]));
  const weekly = period === 'weekly';
  const step = weekly ? 7 : 1;

  const rows = [];
  for (let ms = toMs(weekly ? mondayOf(from) : from); ms <= toMs(to); ms += step * DAY_MS) {
    const start = fromMs(ms);
    const d = byDelivery.get(start) || {};
    const o = byOrder.get(start) || {};
    rows.push({
      period_start: start,
      period_end: weekly ? fromMs(ms + 6 * DAY_MS) : start,
      orders_count: n(o.orders_count),
      subtotal: n(d.subtotal),
      shipping_total: n(d.shipping_total),
      discount_total: n(o.discount_total),
      paid_net: n(o.paid_net),
      outstanding: n(o.outstanding),
      unbilled: n(o.unbilled),
    });
  }
  return { period, from, to, rows };
}

const COLUMNS = [
  { header: 'Periode mulai', key: 'period_start', width: 16 },
  { header: 'Periode selesai', key: 'period_end', width: 16 },
  { header: 'Jumlah pesanan', key: 'orders_count', width: 12 },
  { header: 'Omzet (subtotal)', key: 'subtotal', width: 18 },
  { header: 'Ongkir', key: 'shipping_total', width: 14 },
  { header: 'Diskon', key: 'discount_total', width: 14 },
  { header: 'Dibayar bersih', key: 'paid_net', width: 18 },
  { header: 'Tagihan belum terbayar', key: 'outstanding', width: 20 },
  { header: 'Belum ditagih', key: 'unbilled', width: 18 },
];

// Warna dari frontend/tailwind.config.js; tampilan sama dengan template Rekap di macymoo-ds.
const UNGU = 'FF4D00C9', UNGU_GELAP = 'FF1E054D', KUNING = 'FFF9B822', KREM = 'FFFAF6EE';
const HIJAU_MUDA = 'FFE7F5EC', MERAH_MUDA = 'FFFDE8EC', KUNING_MUDA = 'FFFFF3D1';
const TINT = { paid_net: HIJAU_MUDA, outstanding: MERAH_MUDA, unbilled: KUNING_MUDA };
const TOTAL_FILL = { paid_net: 'FF1B6B3A', outstanding: 'FF9B1C31', unbilled: 'FFC98A0B' };
const RP = '"Rp"#,##0';
const LOGO_PATH = path.join(__dirname, '..', '..', 'assets', 'logo-macymoo.png');
const TEPI = { style: 'thin', color: { argb: 'FFCBC1E8' } };
const KOTAK = { top: TEPI, left: TEPI, bottom: TEPI, right: TEPI };

const fill = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const font = (opt) => ({ name: 'Arial', ...opt });
const tanggal = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Kop di baris 1-4, judul kolom di baris HEADER_ROW, data angka asli di bawahnya (pandas: header=4),
// lalu baris Total dan Ringkasan berupa rumus yang hasilnya sudah tersimpan.
const HEADER_ROW = 5;

async function buildRecapWorkbook(recap) {
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'macymoo';
  const ws = wb.addWorksheet('Rekap', {
    views: [{ state: 'frozen', ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true },
  });
  ws.columns = COLUMNS.map(({ key, width }) => ({ key, width }));
  const put = (address, value, style) => Object.assign(ws.getCell(address), { value }, style);

  [12, 34, 26, 5].forEach((height, i) => {
    const row = ws.getRow(i + 1);
    row.height = height;
    COLUMNS.forEach((_, c) => { row.getCell(c + 1).fill = fill(i === 3 ? KUNING : KREM); });
  });
  ws.addImage(wb.addImage({ filename: LOGO_PATH, extension: 'png' }), { tl: { col: 0, row: 0 }, ext: { width: 72, height: 58 } });
  const first = recap.rows[0];
  const last = recap.rows[recap.rows.length - 1];
  put('B2', `Rekap Penjualan ${recap.period === 'weekly' ? 'Mingguan' : 'Harian'}`,
    { font: font({ size: 20, bold: true, color: { argb: UNGU_GELAP } }), alignment: { vertical: 'bottom' } });
  put('B3', `Periode ${tanggal.format(toMs(first.period_start))} – ${tanggal.format(toMs(last.period_end))}`,
    { font: font({ bold: true, color: { argb: UNGU } }) });
  put('I2', 'Macyourmoo', { font: font({ size: 10, bold: true, color: { argb: UNGU } }), alignment: { horizontal: 'right', vertical: 'bottom' } });

  const head = ws.getRow(HEADER_ROW);
  head.height = 34;
  COLUMNS.forEach((col, c) => Object.assign(head.getCell(c + 1), {
    value: col.header,
    font: font({ bold: true, color: { argb: 'FFFFFFFF' } }),
    fill: fill(UNGU),
    border: KOTAK,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  }));

  const firstData = HEADER_ROW + 1;
  const lastData = HEADER_ROW + recap.rows.length;
  const totalRow = lastData + 1;
  const style = (key) => {
    if (key === 'period_start' || key === 'period_end') return { numFmt: '[$-421]d mmm yyyy', alignment: { horizontal: 'center', vertical: 'middle' } };
    if (key === 'orders_count') return { numFmt: '0', alignment: { horizontal: 'center', vertical: 'middle' } };
    return { numFmt: RP, alignment: { horizontal: 'right', vertical: 'middle', indent: 1 } };
  };

  recap.rows.forEach((data, i) => {
    const row = ws.getRow(firstData + i);
    row.height = 22;
    COLUMNS.forEach(({ key }, c) => Object.assign(row.getCell(c + 1), {
      value: c < 2 ? new Date(toMs(data[key])) : data[key],
      font: font(),
      fill: fill(TINT[key] || (i % 2 ? 'FFF5F2EB' : 'FFFFFFFF')),
      border: KOTAK,
      ...style(key),
    }));
  });

  const total = ws.getRow(totalRow);
  total.height = 28;
  const totals = {};
  COLUMNS.forEach(({ key }, c) => {
    const cell = total.getCell(c + 1);
    if (c >= 2) {
      const L = cell.address.replace(/\d+$/, '');
      totals[key] = { address: cell.address, result: recap.rows.reduce((sum, r) => sum + r[key], 0) };
      cell.value = { formula: `SUM(${L}${firstData}:${L}${lastData})`, result: totals[key].result };
      Object.assign(cell, style(key));
    }
    cell.font = font({ bold: true, size: 12, color: { argb: 'FFFFFFFF' } });
    cell.fill = fill(TOTAL_FILL[key] || UNGU_GELAP);
    cell.border = KOTAK;
  });
  ws.mergeCells(totalRow, 1, totalRow, 2);
  put(`A${totalRow}`, 'Total', { alignment: { horizontal: 'center', vertical: 'middle' } });

  const ringkasan = totalRow + 2;
  put(`A${ringkasan}`, 'Ringkasan', {
    font: font({ size: 12, bold: true, color: { argb: UNGU_GELAP } }),
    fill: fill(KUNING),
    alignment: { horizontal: 'center', vertical: 'middle' },
  });
  [
    ['Total pesanan', 'orders_count', KREM],
    ['Total omzet (subtotal)', 'subtotal', KREM],
    ['Total dibayar bersih', 'paid_net', HIJAU_MUDA],
    ['Total tagihan belum terbayar', 'outstanding', MERAH_MUDA],
    ['Total belum ditagih', 'unbilled', KUNING_MUDA],
  ].forEach(([label, key, tint], i) => {
    const r = ringkasan + i;
    ws.getRow(r).height = 22;
    ws.mergeCells(r, 2, r, 3);
    const base = { fill: fill(tint), border: KOTAK };
    put(`B${r}`, label, { ...base, font: font({ color: { argb: UNGU_GELAP } }), alignment: { vertical: 'middle', indent: 1 } });
    put(`D${r}`, { formula: totals[key].address, result: totals[key].result },
      { ...base, ...style(key), font: font({ bold: true, color: { argb: UNGU_GELAP } }) });
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

module.exports = { buildRecap, buildRecapWorkbook, BUCKET_SQL, mondayOf };