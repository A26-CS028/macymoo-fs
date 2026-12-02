// Ubah error Axios ke bentuk yang dipakai komponen: err.message, status, code, details, retryAfter.
// Tanpa respons (jaringan putus): err.status kosong, komponen menampilkan pesan koneksi.
export function toApiError(e, path) {
  const res = e.response;
  if (!res) {
    const err = new Error('Tidak bisa terhubung ke server');
    err.cause = e;
    return err;
  }
  // Format error kontrak: { error: { code, message, details } }
  const body = res.data && typeof res.data === 'object' ? res.data : {};
  const err = new Error(body.error?.message || `Permintaan gagal (${res.status})`);
  err.status = res.status;
  err.code = body.error?.code;
  err.details = body.error?.details;
  err.retryAfter = Number(res.headers?.['retry-after']) || null; // detik, untuk 429
  // Sesi admin habis/dicabut saat sedang bekerja: kembali ke halaman login
  if (res.status === 401 && path.startsWith('/admin')) window.location.assign('/dapur');
  return err;
}
