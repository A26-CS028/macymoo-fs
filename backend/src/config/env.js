const env = {
  databaseUrl: process.env.DATABASE_URL,
  frontendOrigin: process.env.FRONTEND_ORIGIN,
  jwtSecret: process.env.JWT_SECRET,
  turnstileSecretKey: process.env.TURNSTILE_SECRET_KEY,
  // Layanan AI boleh tidak aktif (uji 13), jadi tidak ikut dicek di bawah.
  aiServiceUrl: process.env.AI_SERVICE_URL?.trim() || undefined,
  aiInternalSecret: process.env.AI_INTERNAL_SECRET?.trim() || undefined,
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS) || 3000,
  // Email kode verifikasi admin lewat Gmail SMTP (App Password). Opsional, lihat mailMode di bawah.
  smtpUser: process.env.SMTP_USER?.trim() || undefined,
  smtpPass: process.env.SMTP_PASS?.replace(/\s/g, '') || undefined, // App Password Google ditampilkan berspasi
  mailFrom: process.env.MAIL_FROM?.trim() || undefined,
  // Notifikasi pesanan baru ke Telegram admin. Opsional: salah satu kosong = notifikasi dimatikan.
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || undefined,
  telegramAdminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || undefined,
};

// Gagal saat start, bukan 500 di setiap login dan pesanan.
const problems = [];
if (!env.databaseUrl) problems.push('DATABASE_URL kosong');
if (!env.jwtSecret || env.jwtSecret.length < 32) problems.push('JWT_SECRET minimal 32 karakter');
// Tanpa FRONTEND_ORIGIN, cors() jatuh ke Access-Control-Allow-Origin: *.
if (!env.frontendOrigin) problems.push('FRONTEND_ORIGIN kosong');
if (!env.turnstileSecretKey) problems.push('TURNSTILE_SECRET_KEY kosong');
if (problems.length) throw new Error(`Konfigurasi tidak valid: ${problems.join(', ')}`);

// Diurai dengan URL, bukan dicocokkan dengan pola awalan: 'http://localhost:80@contoh.com' diawali
// 'http://localhost:' padahal host sebenarnya contoh.com (bagian sebelum @ hanya nama pengguna).
function aiUrlAman(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
}

// Catatan pelanggan dan X-Internal-Secret dikirim ke AI_SERVICE_URL: wajib https (kecuali lokal) dan secret wajib ada.
// AI opsional (uji 13/14), jadi salah konfigurasi TIDAK menghentikan backend: AI dimatikan
// (aiServiceUrl dikosongkan, callAI mengembalikan null) dan alasannya dicatat tanpa nilai env.
const aiProblems = [];
if (env.aiServiceUrl) {
  if (!aiUrlAman(env.aiServiceUrl)) aiProblems.push('AI_SERVICE_URL wajib https');
  if (!env.aiInternalSecret) aiProblems.push('AI_INTERNAL_SECRET kosong');
}
if (aiProblems.length) {
  console.warn(`[config] Layanan AI dimatikan: ${aiProblems.join(', ')}`);
  env.aiServiceUrl = undefined;
}
env.aiProblems = aiProblems;

// Mode email: 'smtp' bila SMTP_USER dan SMTP_PASS terisi. Tanpa itu, di luar Vercel kode dicetak ke log
// server ('log', untuk uji lokal); di Vercel fitur email mati ('off') supaya kode tidak pernah masuk log production.
env.mailMode = env.smtpUser && env.smtpPass ? 'smtp' : process.env.VERCEL ? 'off' : 'log';
env.mailFrom ||= env.smtpUser ? `Macyourmoo <${env.smtpUser}>` : 'Macyourmoo <no-reply@localhost>';

module.exports = env;
