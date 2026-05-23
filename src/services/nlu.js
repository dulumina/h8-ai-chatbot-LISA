import { generateResponse } from "./gemini.js";

const INTENT_KEYWORDS = [
  { keywords: ["syarat", "butuh", "dokumen", "perlu", "bawa", "lengkap"], intent: "cek_persyaratan" },
  { keywords: ["jadwal", "kapan", "jam", "hari", "tanggal", "buka", "tutup", "keliling"], intent: "cek_jadwal" },
  { keywords: ["biaya", "harga", "retribusi", "bayar", "ongkos", "gratis", "berapa"], intent: "cek_biaya" },
  { keywords: ["lapor", "aduan", "rusak", "sampah", "keluhan", "bencana", "banjir", "lubang", "macet"], intent: "buat_laporan" },
  { keywords: ["tiket", "status", "lacak", "progress", "sejauh mana"], intent: "lacak_tiket" },
  { keywords: ["antre", "daftar", "booking", "janji", "nomor", "daftar"], intent: "ambil_antrean" },
  { keywords: ["petugas", "staff", "operator", "orang", "human", "langsung"], intent: "eskalasi" },
  { keywords: ["halo", "hai", "pagi", "siang", "malam", "sore", "makasih", "terima kasih", "trimakasih"], intent: "sapaan" },
];

function keywordMatch(text) {
  const lower = text.toLowerCase();
  const scores = {};
  for (const entry of INTENT_KEYWORDS) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lower.includes(kw)) score++;
    }
    if (score > 0) scores[entry.intent] = score;
  }
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (sorted.length > 0 && sorted[0][1] >= 1) {
    return { intent: sorted[0][0], confidence: 0.6 + (sorted[0][1] * 0.1), method: "keyword" };
  }
  return null;
}

export async function classifyIntent(message) {
  const keywordResult = keywordMatch(message);
  if (keywordResult) return keywordResult;

  try {
    const prompt = `Klasifikasikan intent dari pesan warga berikut untuk chatbot pemerintah daerah LISA.

Pilih salah satu intent berikut:
- cek_persyaratan: menanyakan syarat/dokumen untuk layanan publik (KTP, KK, akta, dll)
- cek_jadwal: menanyakan jadwal operasional layanan atau program
- cek_biaya: menanyakan biaya/retribusi layanan
- buat_laporan: ingin melaporkan masalah (jalan rusak, sampah, banjir, dll)
- lacak_tiket: ingin mengecek status laporan/tiket yang sudah dibuat
- ambil_antrean: ingin mengambil nomor antrean layanan
- eskalasi: ingin bicara dengan petugas manusia
- sapaan: menyapa, ucapan terima kasih
- lainnya: tidak termasuk di atas

Balas HANYA dengan JSON: {"intent": "...", "confidence": 0.0-1.0}

Pesan warga: "${message}"`;

    const response = await generateResponse(prompt, "Kamu adalah classifier intent. Balas hanya dengan JSON.");
    const parsed = JSON.parse(response);
    return {
      intent: parsed.intent || "lainnya",
      confidence: parsed.confidence || 0.5,
      method: "gemini",
    };
  } catch {
    return { intent: "lainnya", confidence: 0.3, method: "fallback" };
  }
}
