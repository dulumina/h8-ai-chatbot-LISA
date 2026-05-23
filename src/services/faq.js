import db, { uuid } from "../config/database.js";

export function searchFaq(query) {
  const lower = query.toLowerCase();
  const all = db.prepare("SELECT * FROM faqs ORDER BY kategori").all();
  const results = [];
  for (const faq of all) {
    let score = 0;
    if (faq.pertanyaan.toLowerCase().includes(lower)) score += 3;
    const kataKunci = lower.split(" ");
    for (const kata of kataKunci) {
      if (kata.length < 2) continue;
      if (faq.pertanyaan.toLowerCase().includes(kata)) score += 1;
      if (faq.jawaban.toLowerCase().includes(kata)) score += 0.5;
      if (faq.kategori.toLowerCase().includes(kata)) score += 1;
    }
    if (score > 0) results.push({ ...faq, score });
  }
  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 3);
}

export function getFaqByKategori(kategori) {
  return db.prepare("SELECT * FROM faqs WHERE kategori = ? ORDER BY pertanyaan").all(kategori);
}

export function getAllFaq() {
  return db.prepare("SELECT * FROM faqs ORDER BY kategori, pertanyaan").all();
}

export function createFaq(kategori, pertanyaan, jawaban) {
  const id = uuid();
  db.prepare("INSERT INTO faqs (id, kategori, pertanyaan, jawaban) VALUES (?, ?, ?, ?)").run(id, kategori, pertanyaan, jawaban);
  return db.prepare("SELECT * FROM faqs WHERE id = ?").get(id);
}

export function updateFaq(id, updates) {
  const fields = [];
  const values = [];
  if (updates.kategori !== undefined) { fields.push("kategori = ?"); values.push(updates.kategori); }
  if (updates.pertanyaan !== undefined) { fields.push("pertanyaan = ?"); values.push(updates.pertanyaan); }
  if (updates.jawaban !== undefined) { fields.push("jawaban = ?"); values.push(updates.jawaban); }
  if (fields.length === 0) return null;
  values.push(id);
  db.prepare(`UPDATE faqs SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  return db.prepare("SELECT * FROM faqs WHERE id = ?").get(id);
}

export function deleteFaq(id) {
  db.prepare("DELETE FROM faqs WHERE id = ?").run(id);
}
