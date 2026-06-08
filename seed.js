import "dotenv/config";
import bcrypt from "bcryptjs";
import db, { uuid, setupDatabase } from "./src/config/database.js";

setupDatabase();

async function seed() {
  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get("admin");
  if (!existing) {
    const hash = await bcrypt.hash("admin123", 10);
    db.prepare("INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)").run(uuid(), "admin", hash);
    console.log("✅ User admin berhasil dibuat (admin / admin123)");
  } else {
    console.log("ℹ️  User admin sudah ada");
  }

  const faqs = [
    { kategori: "KTP", pertanyaan: "Syarat buat e-KTP baru?", jawaban: "1. Fotokopi Kartu Keluarga\n2. Surat pengantar RT/RW\n3. Fotokopi akta kelahiran\n\nDatang ke Disdukcapil dengan dokumen asli untuk verifikasi." },
    { kategori: "KTP", pertanyaan: "Berapa biaya buat e-KTP?", jawaban: "Pembuatan e-KTP *GRATIS* (tidak dipungut biaya). Waspada calo! Laporkan jika ada pungutan liar." },
    { kategori: "KTP", pertanyaan: "Berapa lama proses cetak e-KTP?", jawaban: "Proses cetak e-KTP memakan waktu maksimal 14 hari kerja setelah perekaman data." },
    { kategori: "KK", pertanyaan: "Syarat buat Kartu Keluarga baru?", jawaban: "1. Surat pengantar RT/RW\n2. Fotokopi akta nikah\n3. Fotokopi KTP suami & istri\n4. Pas foto 3x4 (jika diminta)" },
    { kategori: "KK", pertanyaan: "Berapa biaya buat KK?", jawaban: "Pembuatan KK *GRATIS*." },
    { kategori: "Akta", pertanyaan: "Syarat buat akta kelahiran?", jawaban: "1. Surat keterangan lahir dari bidan/dokter\n2. Fotokopi KK orang tua\n3. Fotokopi KTP saksi\n4. Fotokopi buku nikah orang tua\n\nPaling lambat 60 hari setelah kelahiran." },
    { kategori: "Akta", pertanyaan: "Berapa biaya akta kelahiran?", jawaban: "Pembuatan akta kelahiran *GRATIS* jika dilaporkan dalam 60 hari pertama. Setelah itu ada biaya administrasi." },
    { kategori: "Izin Usaha", pertanyaan: "Syarat buat NIB (Nomor Izin Berusaha)?", jawaban: "1. KTP & KK\n2. NPWP (jika ada)\n3. Email aktif\n\nProses online via OSS-RBA, GRATIS! Hubungi Dinas PTSP untuk pendampingan." },
    { kategori: "Izin Usaha", pertanyaan: "Berapa biaya izin usaha mikro?", jawaban: "Izin Usaha Mikro Kecil (IUMK) *GRATIS* melalui OSS-RBA." },
    { kategori: "Jadwal", pertanyaan: "Jam operasional Disdukcapil?", jawaban: "Senin - Kamis: 08.00 - 15.00\nJumat: 08.00 - 14.00\nSabtu & Minggu: Libur" },
    { kategori: "Jadwal", pertanyaan: "Kapan jadwal e-KTP keliling?", jawaban: "Jadwal e-KTP keliling biasanya hari Rabu dan Kamis setiap minggu. Lokasi bergantian tiap kecamatan. Hubungi kelurahan untuk jadwal pasti." },
    { kategori: "Laporan", pertanyaan: "Cara lapor jalan rusak?", jawaban: "Bisa lapor langsung ke LISA dengan:\n1. Sebutkan lokasi jalan\n2. Upload foto (opsional)\n3. Sebutkan tingkat keparahan\n\nKami akan teruskan ke Dinas PUPR." },
    { kategori: "Laporan", pertanyaan: "Cara lapor sampah menumpuk?", jawaban: "Lapor melalui LISA dengan:\n1. Sebutkan lokasi\n2. Upload foto\n3. Tingkat keparahan\n\nAkan ditindaklanjuti oleh Dinas Lingkungan Hidup." },
  ];

  db.prepare("DELETE FROM faqs").run();
  const insert = db.prepare("INSERT INTO faqs (id, kategori, pertanyaan, jawaban) VALUES (?, ?, ?, ?)");
  for (const f of faqs) {
    insert.run(uuid(), f.kategori, f.pertanyaan, f.jawaban);
  }

  console.log(`✅ ${faqs.length} FAQ berhasil di-seed!`);
  process.exit(0);
}

seed();
