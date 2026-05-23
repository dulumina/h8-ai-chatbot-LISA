# 📋 Rencana Pembangunan LISA (Layanan Informasi & Aspirasi Warga)

> **Dasar:** Proyek Express.js + Gemini AI yang sudah ada
> **Target:** Chatbot pemerintah daerah multichannel (WhatsApp/Web/Telegram)

---

## 1. Tahap 1: Foundation (Minggu 1-2)

### 1.1 Refactor Struktur Proyek

```
chatbot/
├── index.js                # Entry point (server Express)
├── src/
│   ├── config/
│   │   └── env.js          # Environment variables
│   ├── routes/
│   │   ├── chat.js         # Endpoint chat utama
│   │   ├── admin.js        # Dashboard admin
│   │   └── webhook.js      # Webhook WhatsApp/Telegram
│   ├── services/
│   │   ├── gemini.js       # Service Gemini AI (dari index.js lama)
│   │   ├── nlu.js          # Intent classification & entity extraction
│   │   └── session.js      # Manajemen sesi percakapan
│   ├── models/
│   │   ├── User.js
│   │   ├── Report.js       # Laporan/pengaduan
│   │   ├── Ticket.js       # Tiket antrean
│   │   └── Faq.js          # Basis pengetahuan FAQ
│   ├── middleware/
│   │   ├── upload.js       # Upload file (dari multer)
│   │   └── auth.js         # Auth dashboard
│   └── utils/
│       ├── response.js     # Format respons
│       └── date.js         # Helper tanggal
├── public/                 # Dashboard admin (React)
├── pland.md                # ✳️ Dokumen ini
├── .env
├── package.json
└── README.md
```

### 1.2 Setup Database (SQLite → PostgreSQL)

- Migrasi dari `better-sqlite3` ke `pg` (PostgreSQL) untuk production
- **Tabel utama:**
  - `users` — data warga (NIK, nama, no. WA, alamat)
  - `sessions` — histori percakapan
  - `faqs` — basis pengetahuan FAQ (kategori, pertanyaan, jawaban)
  - `reports` — laporan pengaduan (tiket, status, lokasi, foto)
  - `services` — daftar layanan publik
  - `appointments` — antrean online

### 1.3 Intent Classification System

Gunakan **Gemini AI + rules-based fallback** untuk klasifikasi intent:

| Intent | Contoh Ucapan |
|--------|--------------|
| `cek_persyaratan` | "Buat KK baru syaratnya apa?" |
| `cek_jadwal` | "Kapan jadwal e-KTP keliling?" |
| `cek_biaya` | "Berapa retribusi izin mikro?" |
| `cek_status_berkas` | "Sudah berapa lama proses KTP saya?" |
| `buat_laporan` | "Jalan rusak di depan pasar" |
| `lacak_tiket` | "Tiket #LISA-2405-001 gimana?" |
| `ambil_antrean` | "Mau ambil antrean KTP" |
| `eskalasi` | "Saya mau bicara petugas" |

**File:** `src/services/nlu.js`

---

## 2. Tahap 2: Core Chat Engine (Minggu 3-4)

### 2.1 Session Manager

- Setiap percakapan punya `session_id` + `context`
- State machine per sesi:

```
[GREETING] → [QUESTION] → [ANSWER/CONFIRM] → [COLLECT_DATA] → [RESOLVE/ESCALATE]
```

**File:** `src/services/session.js`

### 2.2 Dialog Flow untuk Setiap Fitur

#### A. Informasi Layanan

```
Warga: "Cara bikin KK baru?"
  → detect intent: cek_persyaratan
  → query FAQ database
  → jika cocok → tampilkan syarat + link download form
  → jika tidak cocok → generate jawaban via Gemini
  → tawarkan: [Ambil antrean] [Tanya lagi] [Bicara petugas]
```

#### B. Pengaduan Masyarakat

```
Warga: "Saya mau lapor sampah menumpuk"
  → detect intent: buat_laporan
  → minta: lokasi (share location) + foto + tingkat keparahan
  → simpan ke tabel `reports` → generate tiket #LISA-{YY}-{MM}-{NNN}
  → konfirmasi ke warga
  → kirim notifikasi ke dashboard petugas dinas terkait
```

#### C. Antrean Online

```
Warga: "Ambil antrean e-KTP"
  → minta: NIK + tanggal
  → cek jadwal tersedia
  → generate QR code + nomor antrean
  → kirim pengingat H-1 via WA
```

### 2.3 Escalation Handler

- Jika `confidence < 0.6` → tawarkan eskalasi
- Jika warga memilih eskalasi → simpan ke queue petugas
- Petugas melihat di dashboard dan bisa reply langsung

---

## 3. Tahap 3: Channel Integration (Minggu 5-6)

### 3.1 WhatsApp Business API

- Provider: **Fonnte** atau **WATI** (biaya rendah)
- Webhook receiver: `POST /webhook/whatsapp`
- Kirim pesan: teks, gambar, dokumen, location button
- **File:** `src/routes/webhook.js`

### 3.2 Telegram Bot

- Telegram Bot API (gratis)
- Webhook: `POST /webhook/telegram`
- Support: inline keyboard, location sharing, photo upload

### 3.3 Web Chat Widget

- Embeddable chat bubble untuk website desa/kota
- Real-time via Socket.IO
- **File:** `public/widget.js`

---

## 4. Tahap 4: Admin Dashboard (Minggu 7-8)

### 4.1 Backend Dashboard Routes

| Endpoint | Fungsi |
|----------|--------|
| `GET /admin/reports` | Daftar laporan warga |
| `PATCH /admin/reports/:id` | Ubah status laporan |
| `GET /admin/faqs` | Kelola FAQ |
| `POST /admin/faqs` | Tambah FAQ |
| `GET /admin/stats` | Statistik chatbot |
| `GET /admin/conversations` | Riwayat percakapan |
| `POST /admin/reply` | Petugas membalas chat |

### 4.2 Frontend Dashboard (React)

- Login admin (sederhana, bcrypt)
- Halaman: Reports, FAQ Management, Stats, Live Chat
- **File:** `public/dashboard/`

---

## 5. Tahap 5: Integrasi Sistem Pemda (Minggu 9-10)

### 5.1 Integrasi Eksternal (Stub/Simulasi)

Karena akses ke sistem pemda terbatas, buat **mock API** untuk simulasi:

- **SISKEUDES mock** → `GET /mock/siskeudes/realisasi/{desa_id}`
- **SIPP mock** → `GET /mock/sipp/antrean/{nik}`
- **Dukcapil mock** → `GET /mock/dukcapil/validasi/{nik}`

Integrasi sungguhan dilakukan setelah MoU dengan dinas terkait.

### 5.2 SP4N-LAPOR Integration

- Kirim laporan warga ke SP4N-LAPOR via API jika memenuhi kriteria
- **File:** `src/services/sp4n.js`

---

## 6. Tahap 6: Testing & Launch (Minggu 11-12)

### 6.1 Testing

| Jenis | Tools |
|-------|-------|
| Unit test | Vitest / Jest |
| Integration test | Supertest |
| Bot conversation test | Script simulasi chat |
| Load test | k6 (100+ percakapan simultan) |

### 6.2 UAT (User Acceptance Test)

- Internal: pegawai pemda & karang taruna (20 orang)
- Eksternal: 2 kecamatan (50 warga)

### 6.3 Launch

- **Soft launch** → 2 kecamatan, kumpulkan feedback
- **Hard launch** → publikasi via medsos, spanduk, WhatsApp blast

---

## 7. Tech Stack Final

| Layer | Teknologi | Keterangan |
|-------|-----------|------------|
| Runtime | Node.js 24+ | ESM |
| Framework | Express.js 5 | Backend |
| AI Engine | Google Gemini (via `@google/genai`) | Intent + dialog |
| Database | PostgreSQL + Redis (cache) | Data utama |
| ORM | Drizzle ORM atau raw `pg` | Ringan |
| Queue | BullMQ (Redis) | Antrean notifikasi |
| Channel WA | Fonnte API | Webhook |
| Channel Telegram | Grammy / node-telegram-bot-api | Polling/webhook |
| Frontend | React + Vite | Dashboard admin |
| Realtime | Socket.IO | Live chat dashboard |
| Auth | bcryptjs + JWT | Dashboard |
| Deployment | Docker + VPS (DigitalOcean) | Production |

---

## 8. Milestone & Timeline

```
Minggu 1-2  ████████░░░░  Foundation (struktur, DB, intent)
Minggu 3-4  ████████░░░░  Core chat engine (FAQ, laporan, antrean)
Minggu 5-6  ████████░░░░  Channel integration (WA, Telegram, Web)
Minggu 7-8  ████████░░░░  Admin dashboard (full CRUD)
Minggu 9-10 ████████░░░░  Integrasi sistem pemda (stub)
Minggu 11-12████████░░░░  Testing, UAT, Launch
```

---

## 9. Prioritas Fitur (MVP vs Post-MVP)

### ✅ MVP (Minggu 1-8)

- [x] Intent classification via Gemini
- [x] FAQ interaktif (cek syarat, jadwal, biaya)
- [x] Laporan/pengaduan dengan tiket
- [x] Ambil antrean online
- [x] Channel WhatsApp + Web
- [x] Dashboard admin petugas
- [x] Eskalasi ke petugas

### 🔜 Post-MVP

- [ ] Integrasi SISKEUDES, SIPP, Dukcapil (real)
- [ ] SP4N-LAPOR sync
- [ ] Voice note support
- [ ] Broadcast blast ke warga
- [ ] Survei kepuasan otomatis
- [ ] Kamus sinonim bahasa daerah
- [ ] Pengingat jadwal (vaksinasi, bansos)

---

## 10. Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|----------|
| Gemini API latency > 3 detik | Tambah cache FAQ (Redis), fallback rules-based |
| Biaya WA API mahal | Batasi session length, prioritaskan Telegram |
| Petugas tidak responsif di dashboard | SLA internal, notifikasi via WA ke HP dinas |
| Database SQLite bottleneck | Migrasi ke PostgreSQL di minggu 2 |
| Bahasa daerah tidak dikenali | Tambah synonym dictionary di NLU layer |

---

## 11. Cara Memulai

```bash
# 1. Clone & install
git clone <repo-url>
cd chatbot
npm install

# 2. Setup environment
cp contoh.env .env
# isi GEMINI_API_KEY, DATABASE_URL, FONNTE_API_KEY, dll.

# 3. Setup database
npm run db:migrate

# 4. Jalankan development
npm run dev

# 5. Akses
# Web chat: http://localhost:3030
# Dashboard: http://localhost:3030/admin
# API: http://localhost:3030/api
```

---

> **Dokumen ini hidup** — akan diperbarui seiring perkembangan proyek.
> Last updated: ${new Date().toISOString().split('T')[0]}
