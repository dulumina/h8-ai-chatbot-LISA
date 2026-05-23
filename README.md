# 🤖 LISA — Layanan Informasi & Aspirasi Warga

Chatbot pemerintah daerah berbasis AI yang memudahkan warga mengakses layanan publik dan menyampaikan aspirasi melalui web chat.

Dibangun di atas proyek **Hactive8 B22 — AI Productivity & API Integration**.

## Fitur

### LISA Chatbot (Warga — tanpa login)
| Fitur | Contoh |
|-------|--------|
| **Cek Persyaratan** | "Syarat buat KK baru apa?" |
| **Cek Jadwal** | "Kapan jadwal e-KTP keliling?" |
| **Cek Biaya** | "Berapa biaya buat KTP?" |
| **Laporan Pengaduan** | "Saya mau lapor jalan rusak" |
| **Lacak Tiket** | "Lacak LISA-2605-001" |
| **Ambil Antrean** | "Mau ambil antrean KTP" |
| **Eskalasi ke Petugas** | "Saya mau bicara petugas" |

### AI Chat (Pengguna — perlu login)
- Chat bebas dengan Google Gemini AI
- Upload dan analisis file (gambar, audio, dokumen)
- Riwayat percakapan per user

### Dashboard Admin
- Statistik real-time (laporan, FAQ, antrean, chat)
- Kelola laporan warga (ubah status: diterima → diproses → selesai)
- CRUD FAQ knowledge base
- Monitoring antrean online

## Tech Stack

| Teknologi | Kegunaan |
|-----------|----------|
| Node.js (ESM) | Runtime JavaScript |
| Express.js 5 | Web framework |
| Google Gemini (`@google/genai`) | AI engine (intent + dialog) |
| better-sqlite3 | Database SQLite |
| Multer | Upload file |
| bcryptjs | Password hashing |
| dotenv | Environment variables |

## Struktur Proyek

```
chatbot/
├── index.js                 # Entry point server
├── seed.js                  # Seeder FAQ
├── src/
│   ├── config/
│   │   └── database.js      # Koneksi DB & schema
│   ├── services/
│   │   ├── gemini.js         # Gemini AI wrapper
│   │   ├── nlu.js            # Intent classification
│   │   ├── session.js        # State machine chat
│   │   ├── faq.js            # Knowledge base FAQ
│   │   ├── report.js         # Laporan & tiket
│   │   └── appointment.js    # Antrean online
│   ├── routes/
│   │   ├── chat.js           # LISA dialog engine
│   │   └── admin.js          # Admin dashboard API
│   └── middleware/
│       └── adminAuth.js      # Admin auth
├── public/
│   ├── index.html            # AI Chat (login required)
│   ├── style.css
│   ├── script.js
│   ├── chat/                 # LISA web chat publik
│   │   ├── index.html
│   │   ├── style.css
│   │   └── script.js
│   └── admin/                # Admin dashboard
│       ├── index.html
│       ├── style.css
│       └── script.js
├── pland.md                  # Rencana pembangunan
├── contoh.env
├── .env
├── package.json
└── README.md
```

## Persiapan

### Prasyarat
- Node.js v24+
- API key Google Gemini ([dapatkan di AI Studio](https://aistudio.google.com/u/0/api-keys))

### Instalasi

```bash
npm install
```

### Konfigurasi

```bash
cp contoh.env .env
```

Isi `.env`:
```
GEMINI_API_KEY=your_api_key_here
PORT=8000
```

### Seed Data FAQ

```bash
node seed.js
```

### Menjalankan Server

```bash
node index.js
```

Server akan berjalan di `http://localhost:8000`.

## Akses Aplikasi

| Halaman | URL | Auth |
|---------|-----|------|
| LISA Chatbot Warga | `/chat` | Tidak perlu |
| AI Chat (Gemini) | `/` | Login (register) |
| Admin Dashboard | `/admin` | `admin` / `admin123` |

## API Reference

### LISA Chat

#### `POST /api/chat/warga`
Kirim pesan ke LISA chatbot (tanpa auth).

**Request body:**
```json
{
  "message": "Syarat buat KTP?",
  "session_id": ""         // kosongkan untuk sesi baru
}
```

**Response:**
```json
{
  "reply": "Saya temukan informasi berikut...",
  "session_id": "uuid-...",
  "context": {}
}
```

#### `POST /api/chat/reset`
Reset sesi percakapan.

### Dashboard Admin

#### `POST /api/admin/login`
```json
{ "username": "admin", "password": "admin123" }
```

#### `GET /api/admin/stats`
Statistik dashboard (laporan, FAQ, antrean, chat hari ini).

#### `GET /api/admin/reports?status=diterima`
Daftar laporan (opsional filter status).

#### `PATCH /api/admin/reports/:id`
```json
{ "status": "diproses" }
```

#### `GET /api/admin/faqs`
Daftar semua FAQ.

#### `POST /api/admin/faqs`
```json
{ "kategori": "KTP", "pertanyaan": "...", "jawaban": "..." }
```

#### `PUT /api/admin/faqs/:id`
#### `DELETE /api/admin/faqs/:id`

### AI Chat (Gemini)

#### `POST /api/register`
#### `POST /api/login`
#### `POST /api/conversations/:id/messages`
#### `POST /generate-text`
#### `POST /generate-from-file`

(Lihat endpoint lengkap di kode atau dokumentasi sebelumnya.)

## Dialog Flow LISA

```
[Warga] → "Halo LISA"
  → LISA menyapa & menampilkan menu

[Warga] → "Syarat buat KTP"
  → Keyword match → FAQ → tampilkan jawaban

[Warga] → "Saya mau lapor jalan rusak"
  → State: collecting_description → collecting_severity
    → collecting_location → confirm → tiket #LISA-YYMM-NNN

[Warga] → "Mau ambil antrean KTP"
  → State: selecting_service → selecting_date → confirm
    → nomor antrean

[Warga] → "Lacak LISA-2605-001"
  → Cek database → tampilkan status
```

## Lisensi

ISC
