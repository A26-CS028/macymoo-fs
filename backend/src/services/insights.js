// Panel DS Q1–Q5 di halaman Rekap (GET /admin/recap/insights).
// Rumus mengikuti tim Data Science: macymoo-ds docs/business_questions.md, notebook 02 (Q1) dan
// notebook 03 (Q2–Q5, masing-masing dengan cek ketepatan). Aturan D01–D05 di docs/data_limitation_log.md.
// Hanya angka, nama menu/opsi, dan alasan dari riwayat: tanpa nama, HP, alamat, token, atau kode pesanan.
//
// Rentang tanggal (from, to) sama dengan Rekap:
// * Q1, Q2, Q5 menurut deliveries.delivery_date (tanggal masak = tanggal kirim, A07).
// * Q3, Q4 per pesanan, menurut tanggal kirim pertama (sama dengan recap_orders.first_delivery_date).

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
// Umur tagihan (Q4), sama dengan pd.cut notebook 03: (0,1], (1,3], (3,7], (7,∞) hari
const UMUR = [['< 1 hari', 1], ['1–3 hari', 3], ['3–7 hari', 7], ['> 7 hari', Infinity]];
const MAKS_ALASAN = 3;

// Item yang dimasak: pesanan diproses/selesai (D01), pengiriman di rentang tanggal.
const ITEM_AKTIF = `
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id AND o.status IN ('diproses', 'selesai')
  JOIN deliveries d ON d.id = oi.delivery_id AND d.delivery_date BETWEEN $1 AND $2`;

// Pesanan menurut tanggal kirim pertama (Q3, Q4)
const PESANAN_RENTANG = `
  SELECT o.* FROM orders o
   WHERE (SELECT MIN(delivery_date) FROM deliveries WHERE order_id = o.id) BETWEEN $1 AND $2`;

const SQL = {
  // Q1: omzet = qty × (harga + opsi), tanpa ongkir dan diskon (D01). menu_id kosong = "Lainnya".
  menu: `
    WITH item AS (
      SELECT oi.menu_id, oi.qty,
             oi.qty * (oi.unit_price + COALESCE(op.extra, 0)) AS line_total
      ${ITEM_AKTIF}
      LEFT JOIN (SELECT order_item_id, SUM(extra_price) AS extra FROM order_item_options GROUP BY 1) op
        ON op.order_item_id = oi.id
    )
    SELECT m.id AS menu_id, m.name, m.is_available,
           COALESCE(SUM(i.qty), 0) AS qty, COALESCE(SUM(i.line_total), 0) AS revenue
      FROM menus m LEFT JOIN item i ON i.menu_id = m.id
     GROUP BY m.id, m.name, m.is_available
    UNION ALL
    SELECT NULL, NULL, NULL, COALESCE(SUM(qty), 0), COALESCE(SUM(line_total), 0) FROM item WHERE menu_id IS NULL`,

  // Q2: porsi per tanggal masak; kolaborasi (minuman) tidak dihitung, bonus dihitung (D03, D05).
  porsi: `
    SELECT d.delivery_date::text AS date, SUM(oi.qty) AS portions
    ${ITEM_AKTIF}
     WHERE oi.item_type <> 'kolaborasi'
     GROUP BY 1`,

  // Q3: diundur (event rescheduled), dibatalkan (status), lewat batas bayar (D04: bayar di muka,
  // pernah lewat 4 jam setelah tagihan: bayar pertama sesudah batas, atau belum bayar saat batas lewat
  // dan belum dibatalkan sebelum itu).
  gangguan: `
    WITH p AS (${PESANAN_RENTANG})
    SELECT
      (SELECT COUNT(*) FROM p) AS orders,
      (SELECT COUNT(DISTINCT e.order_id) FROM order_events e JOIN p ON p.id = e.order_id
        WHERE e.event_type = 'rescheduled') AS rescheduled,
      (SELECT COUNT(*) FROM p WHERE p.status = 'dibatalkan') AS cancelled,
      COUNT(t.id) AS billed,
      COUNT(t.id) FILTER (WHERE t.lewat) AS overdue
    FROM (
      SELECT p.id,
             COALESCE(bp.first_paid > p.invoice_sent_at + interval '4 hours', false)
             OR (bp.first_paid IS NULL
                 AND p.invoice_sent_at + interval '4 hours' < LEAST(COALESCE(c.cancelled_at, $3::timestamptz), $3::timestamptz)) AS lewat
        FROM p
        LEFT JOIN LATERAL (SELECT MIN(paid_at) AS first_paid FROM payments
                            WHERE order_id = p.id AND type <> 'refund') bp ON true
        LEFT JOIN LATERAL (SELECT MIN(created_at) AS cancelled_at FROM order_events
                            WHERE order_id = p.id AND event_type = 'cancelled') c ON true
       WHERE p.pay_timing = 'di_muka' AND p.invoice_sent_at IS NOT NULL
    ) t`,

  // Q3: alasan. Jadwal ulang per event; pembatalan per pesanan dibatalkan (alasan event cancelled).
  alasan: `
    WITH p AS (${PESANAN_RENTANG})
    SELECT 'rescheduled' AS kind, COALESCE(NULLIF(TRIM(e.reason), ''), 'Tanpa alasan') AS reason, COUNT(*) AS n
      FROM order_events e JOIN p ON p.id = e.order_id
     WHERE e.event_type = 'rescheduled'
     GROUP BY 2
    UNION ALL
    SELECT 'cancelled', COALESCE(NULLIF(TRIM(c.reason), ''), 'Tanpa alasan'), COUNT(*)
      FROM p
      LEFT JOIN LATERAL (SELECT reason FROM order_events
                          WHERE order_id = p.id AND event_type = 'cancelled'
                          ORDER BY created_at DESC LIMIT 1) c ON true
     WHERE p.status = 'dibatalkan'
     GROUP BY 2`,

  // Q4: tagihan terbuka = tagihan terkirim, tidak dibatalkan, Belum Bayar atau DP.
  // Sisa dari recap_orders.outstanding (rumus Sisa tagihan, data dictionary bagian 18).
  tagihan: `
    SELECT r.outstanding, EXTRACT(EPOCH FROM ($3::timestamptz - o.invoice_sent_at)) / 86400 AS age_days
      FROM recap_orders r JOIN orders o ON o.id = r.order_id
     WHERE o.invoice_sent_at IS NOT NULL AND o.pay_status IN ('belum_bayar', 'dp')
       AND r.first_delivery_date BETWEEN $1 AND $2`,

  // Q5: opsi pada item menu yang dimasak. Pedas wajib dipilih, jadi dilihat sebarannya saja.
  opsi: `
    WITH mi AS (SELECT oi.id, oi.qty ${ITEM_AKTIF} WHERE oi.item_type = 'menu')
    SELECT mo.option_group, mo.name, COUNT(*) AS items, SUM(mi.qty) AS portions
      FROM mi
      JOIN order_item_options oio ON oio.order_item_id = mi.id
      JOIN menu_options mo ON mo.id = oio.menu_option_id
     GROUP BY 1, 2`,
  opsiTotal: `
    WITH mi AS (SELECT oi.id, oi.qty ${ITEM_AKTIF} WHERE oi.item_type = 'menu')
    SELECT COUNT(*) AS items, COALESCE(SUM(qty), 0) AS portions,
           COUNT(*) FILTER (WHERE EXISTS (
             SELECT 1 FROM order_item_options oio JOIN menu_options mo ON mo.id = oio.menu_option_id
              WHERE oio.order_item_id = mi.id AND mo.option_group IS DISTINCT FROM 'pedas')) AS items_with_custom
      FROM mi`,
};

const num = (v) => Number(v) || 0;
const persen = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const toMs = (ymd) => Date.UTC(...ymd.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)));
const ymdOf = (ms) => new Date(ms).toISOString().slice(0, 10);

function q1(rows) {
  const lain = rows.find((r) => r.menu_id == null) || { qty: 0, revenue: 0 };
  const menus = rows
    .filter((r) => r.menu_id != null && (r.is_available || num(r.qty) > 0)) // menu nonaktif tanpa penjualan disembunyikan
    .map((r) => ({ menu_id: Number(r.menu_id), name: r.name, qty: num(r.qty), revenue: num(r.revenue) }));
  const total = menus.reduce((s, m) => s + m.revenue, 0) + num(lain.revenue);
  return {
    total_revenue: total,
    menus: menus.map((m) => ({ ...m, share: persen(m.revenue, total) }))
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || a.menu_id - b.menu_id),
    other: { qty: num(lain.qty), revenue: num(lain.revenue), share: persen(num(lain.revenue), total) },
  };
}

// Rata-rata memakai semua tanggal kalender di rentang (hari tanpa kiriman = 0), seperti notebook 03.
function q2(rows, from, to) {
  const porsi = new Map(rows.map((r) => [r.date, num(r.portions)]));
  const per = HARI.map((day) => ({ day, days: 0, total: 0 }));
  let puncak = null;
  for (let ms = toMs(from); ms <= toMs(to); ms += 86400000) {
    const date = ymdOf(ms);
    const p = porsi.get(date) || 0;
    const w = per[(new Date(ms).getUTCDay() + 6) % 7]; // Senin = 0
    w.days += 1; w.total += p;
    if (p > 0 && (!puncak || p > puncak.portions)) puncak = { date, portions: p };
  }
  const weekdays = per.map((w) => ({ ...w, average: w.days ? Math.round((w.total / w.days) * 10) / 10 : 0 }));
  const total = weekdays.reduce((s, w) => s + w.total, 0);
  const sibuk = total > 0 ? weekdays.reduce((a, b) => (b.average > a.average ? b : a)) : null;
  return { total_portions: total, weekdays, busiest_day: sibuk && sibuk.day, peak_date: puncak };
}

function q3(row, alasan) {
  const r = row || {};
  const daftar = (kind) => alasan.filter((a) => a.kind === kind)
    .map((a) => ({ reason: a.reason, count: num(a.n) }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
    .slice(0, MAKS_ALASAN);
  const orders = num(r.orders);
  return {
    orders,
    rescheduled: { orders: num(r.rescheduled), share: persen(num(r.rescheduled), orders), reasons: daftar('rescheduled') },
    cancelled: { orders: num(r.cancelled), share: persen(num(r.cancelled), orders), reasons: daftar('cancelled') },
    overdue: { orders: num(r.overdue), billed: num(r.billed), share: persen(num(r.overdue), num(r.billed)) },
  };
}

function q4(rows) {
  const ages = UMUR.map(([label]) => ({ label, orders: 0, outstanding: 0 }));
  let oldest = null;
  for (const r of rows) {
    const umur = Math.max(0, Number(r.age_days) || 0);
    const b = ages[UMUR.findIndex(([, maks]) => umur <= maks)];
    b.orders += 1; b.outstanding += num(r.outstanding);
    oldest = oldest == null ? umur : Math.max(oldest, umur);
  }
  return {
    orders: rows.length,
    outstanding: ages.reduce((s, a) => s + a.outstanding, 0),
    oldest_days: oldest == null ? null : Math.round(oldest * 10) / 10,
    ages,
  };
}

function q5(rows, total) {
  const t = total || {};
  const items = num(t.items);
  const urut = (a, b) => b.portions - a.portions || b.items - a.items || a.name.localeCompare(b.name);
  const ke = (r) => ({ name: r.name, items: num(r.items), portions: num(r.portions) });
  const pedas = rows.filter((r) => r.option_group === 'pedas').map(ke);
  const pedasPorsi = pedas.reduce((s, r) => s + r.portions, 0);
  return {
    menu_items: items,
    portions: num(t.portions),
    items_with_custom: num(t.items_with_custom),
    custom_share: persen(num(t.items_with_custom), items),
    options: rows.filter((r) => r.option_group !== 'pedas').map(ke)
      .map((r) => ({ ...r, share: persen(r.items, items) })).sort(urut),
    spice: pedas.map((r) => ({ ...r, share: persen(r.portions, pedasPorsi) })).sort(urut),
  };
}

function buildInsights({ from, to, menu, porsi, gangguan, alasan, tagihan, opsi, opsiTotal }) {
  return {
    from,
    to,
    menu_revenue: q1(menu),
    busiest_days: q2(porsi, from, to),
    disruptions: q3(gangguan[0], alasan),
    open_bills: q4(tagihan),
    custom_options: q5(opsi, opsiTotal[0]),
  };
}

async function loadInsights(pool, { from, to, now = new Date() }) {
  const p2 = [from, to];
  const p3 = [from, to, now.toISOString()];
  const [menu, porsi, gangguan, alasan, tagihan, opsi, opsiTotal] = await Promise.all([
    pool.query(SQL.menu, p2), pool.query(SQL.porsi, p2), pool.query(SQL.gangguan, p3),
    pool.query(SQL.alasan, p2), pool.query(SQL.tagihan, p3), pool.query(SQL.opsi, p2), pool.query(SQL.opsiTotal, p2),
  ]);
  return buildInsights({
    from, to,
    menu: menu.rows, porsi: porsi.rows, gangguan: gangguan.rows, alasan: alasan.rows,
    tagihan: tagihan.rows, opsi: opsi.rows, opsiTotal: opsiTotal.rows,
  });
}

module.exports = { loadInsights, buildInsights, SQL, HARI };
