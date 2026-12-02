import axios from 'axios';
import { toApiError } from './apiError.js';

// Default same-origin: di Vercel /api di-rewrite ke backend, di lokal lewat proxy Vite.
const BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

// Semua panggilan API lewat satu instance Axios: cookie sesi admin ikut (withCredentials),
// status di luar 2xx dilempar sebagai error. Tanpa timeout, sama dengan fetch sebelumnya (unggah foto bisa lama).
const http = axios.create({ baseURL: BASE_URL, withCredentials: true });

// Opsi tetap berbentuk fetch ({ method, body, headers }) supaya pemanggil tidak berubah.
export async function api(path, { method = 'GET', body, headers, signal } = {}) {
  // Mock hanya saat development; di build produksi import.meta.env.DEV = false sehingga blok ini dibuang.
  if (import.meta.env.DEV && import.meta.env.VITE_MOCK !== 'false') {
    const { mockApi } = await import('./mock.js');
    const data = await mockApi(path, { method, body, headers });
    if (data !== undefined) return data;
  }
  // body string = JSON dari JSON.stringify; FormData dikirim apa adanya (Axios mengisi boundary multipart)
  const isJson = body !== undefined && !(body instanceof FormData);
  try {
    const res = await http.request({
      url: path,
      method,
      data: body,
      signal,
      headers: { ...(isJson && { 'Content-Type': 'application/json' }), ...headers },
    });
    return res.status === 204 ? null : res.data;
  } catch (e) {
    throw toApiError(e, path);
  }
}
