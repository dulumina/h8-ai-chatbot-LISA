import db from "../config/database.js";
import { searchKnowledge } from "./knowledge.js";

function tokenize(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(t => t.length > 1);
}

function buildIndex(docs) {
  const docCount = docs.length;
  const df = {};
  const docTerms = docs.map((doc, i) => {
    const terms = tokenize(doc.pertanyaan + ' ' + doc.jawaban + ' ' + doc.kategori);
    const tf = {};
    for (const t of terms) {
      tf[t] = (tf[t] || 0) + 1;
      if (!df[t]) df[t] = new Set();
      df[t].add(i);
    }
    const maxTf = Math.max(...Object.values(tf), 1);
    for (const t in tf) tf[t] /= maxTf;
    return { id: doc.id, kategori: doc.kategori, pertanyaan: doc.pertanyaan, jawaban: doc.jawaban, tf };
  });
  const idf = {};
  for (const t in df) idf[t] = Math.log((docCount + 1) / (df[t].size + 1)) + 1;
  return { docTerms, idf };
}

function cosineSimilarity(queryVec, docVec, idf) {
  const allTerms = new Set([...Object.keys(queryVec), ...Object.keys(docVec)]);
  let dot = 0, qMag = 0, dMag = 0;
  for (const t of allTerms) {
    const qw = (queryVec[t] || 0) * (idf[t] || 1);
    const dw = (docVec[t] || 0) * (idf[t] || 1);
    dot += qw * dw;
    qMag += qw * qw;
    dMag += dw * dw;
  }
  if (qMag === 0 || dMag === 0) return 0;
  return dot / (Math.sqrt(qMag) * Math.sqrt(dMag));
}

let _index = null;
let _allFaqs = null;

function getIndex() {
  if (!_allFaqs) _allFaqs = db.prepare("SELECT id, kategori, pertanyaan, jawaban FROM faqs").all();
  if (!_index) _index = buildIndex(_allFaqs);
  return _index;
}

function keywordScore(query, faq) {
  const qLower = query.toLowerCase();
  let score = 0;
  if (faq.pertanyaan.toLowerCase().includes(qLower)) score += 2;
  const kata = qLower.split(/\s+/);
  for (const k of kata) {
    if (k.length < 2) continue;
    if (faq.pertanyaan.toLowerCase().includes(k)) score += 1;
    if (faq.jawaban.toLowerCase().includes(k)) score += 0.5;
    if (faq.kategori.toLowerCase().includes(k)) score += 0.8;
  }
  return score;
}

export function retrieve(query, maxResults = 5) {
  if (!query || !query.trim()) return [];
  const { docTerms, idf } = getIndex();
  const queryTerms = tokenize(query);
  const queryTf = {};
  for (const t of queryTerms) queryTf[t] = (queryTf[t] || 0) + 1;
  const maxQt = Math.max(...Object.values(queryTf), 1);
  for (const t in queryTf) queryTf[t] /= maxQt;

  const faqResults = docTerms.map((doc, i) => {
    const tfidfSim = cosineSimilarity(queryTf, doc.tf, idf);
    const kwScore = keywordScore(query, _allFaqs[i]);
    const combined = tfidfSim * 0.6 + Math.min(kwScore / 5, 1) * 0.4;
    return { ...doc, source: 'faq', score: combined, tfidfSim, kwScore };
  });

  const knowResults = searchKnowledge(query, maxResults).map(r => ({
    source: 'knowledge',
    doc_title: r.doc_title,
    content: r.content,
    score: Math.min(r.score / 3, 1) * 1.2,
  }));

  const merged = [...faqResults, ...knowResults];
  merged.sort((a, b) => b.score - a.score);
  return merged.slice(0, maxResults).filter(r => r.score > 0.05);
}

export function formatContext(results) {
  if (!results.length) return '';
  const lines = results.map((r, i) => {
    if (r.source === 'faq') {
      return `[${i + 1}] Kategori: ${r.kategori}\n    Tanya: ${r.pertanyaan}\n    Jawab: ${r.jawaban}`;
    }
    return `[${i + 1}] Dokumen: ${r.doc_title}\n    ${r.content}`;
  });
  return 'INFORMASI YANG HARUS KAMU GUNAKAN UNTUK MENJAWAB:\n\n' + lines.join('\n\n') + '\n\nJAWABLAH BERDASARKAN INFORMASI DI ATAS. Jika informasinya tidak cukup, katakan dengan jujur bahwa kamu tidak memiliki data tersebut.';
}

export function invalidateCache() {
  _index = null;
  _allFaqs = null;
}
