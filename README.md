# Monitoring Program Kerja Dakwah

Tahap 1: kerangka aplikasi, login email + password, koneksi ke Supabase.

Variabel yang dibutuhkan (isi di Vercel > Settings > Environment Variables, atau di file `.env` untuk dijalankan lokal):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (publishable key; jangan pernah memakai kunci service_role / secret)

Jalankan lokal: `npm install` lalu `npm run dev`.
