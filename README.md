# Hactive8 B22 — AI Productivity & API Integration

Proyek praktek untuk sesi **"AI Productivity and AI API Integration for Developers"** dari Hactive8. REST API sederhana yang membungkus **Google Gemini AI** menggunakan Express.js.

## Fitur

- **Generate Text** — Mengirim prompt teks ke Gemini dan mendapatkan respons AI.
- **Generate dari File** — Upload file (gambar, audio, dokumen) untuk dianalisis oleh Gemini, dengan prompt opsional.

## Tech Stack

| Teknologi     | Kegunaan                           |
| ------------- | ---------------------------------- |
| Node.js (ESM) | Runtime JavaScript                 |
| Express.js 5  | Web framework                      |
| @google/genai | SDK resmi Google Gemini API        |
| Multer        | Middleware upload file (in-memory) |
| dotenv        | Manajemen environment variables    |

## Persiapan

### Prasyarat

- Node.js v24+
- API key Google Gemini ([dapatkan di AI Studio](https://aistudio.google.com/u/0/api-keys))

### Instalasi

```bash
npm install
```

### Konfigurasi

Salin file contoh environment lalu isi API key:

```bash
cp contoh.env .env
```

Isi `.env`:

```
GEMINI_API_KEY=your_api_key_here
PORT=3030
```

### Menjalankan Server

```bash
node index.js
```

Server akan berjalan di `http://localhost:3030`.

## API Reference

### `POST /generate-text`

Mengirim prompt teks ke Gemini.

**Request body (`application/json`):**

```json
{
  "prompt": "Jelaskan tentang AI dalam satu paragraf"
}
```

**Response (200):**

```json
{
  "result": "Kecerdasan Buatan (AI) adalah..."
}
```

### `POST /generate-from-file`

Upload file untuk dianalisis Gemini.

**Request (`multipart/form-data`):**

| Field    | Tipe   | Keterangan                |
| -------- | ------ | ------------------------- |
| `file`   | File   | File yang akan dianalisis |
| `prompt` | String | Prompt opsional           |

Jika prompt tidak dikirim, sistem akan menggunakan prompt default berdasarkan tipe file:

| Tipe MIME | Prompt Default (terjemahan)               |
| --------- | ----------------------------------------- |
| `image/*` | "Buat deskripsi dari gambar berikut."     |
| `audio/*` | "Buatkan transkrip dari rekaman berikut." |
| Lainnya   | "Buat ringkasan dari dokumen berikut."    |

**Response (200):**

```json
{
  "result": "Gambar ini menunjukkan..."
}
```

**Error (400):**

```json
{
  "message": "File is required."
}
```

## Struktur Proyek

```
hactive8-b22/
├── index.js          # Entry point & seluruh logika server
├── package.json      # Manifes proyek & dependencies
├── contoh.env        # Template environment variables
├── .env              # Environment variables (jangan di-commit)
└── .gitignore        # Aturan ignore git
```

## Lisensi

ISC
