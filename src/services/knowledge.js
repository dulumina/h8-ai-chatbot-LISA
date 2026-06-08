import db, { uuid } from "../config/database.js";

function chunkText(text, maxWords = 200) {
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim());
  const chunks = [];
  for (const p of paragraphs) {
    const words = p.split(/\s+/);
    for (let i = 0; i < words.length; i += maxWords) {
      chunks.push(words.slice(i, i + maxWords).join(' '));
    }
  }
  return chunks.length ? chunks : [text];
}

export function addDocument(title, filename, content, filetype = 'text') {
  const id = uuid();
  db.prepare("INSERT INTO knowledge_docs (id, title, filename, filetype) VALUES (?, ?, ?, ?)").run(id, title, filename, filetype);

  const chunks = chunkText(content);
  const insert = db.prepare("INSERT INTO knowledge_chunks (id, doc_id, content, chunk_index) VALUES (?, ?, ?, ?)");
  for (let i = 0; i < chunks.length; i++) {
    insert.run(uuid(), id, chunks[i].trim(), i);
  }

  return { id, title, filename, filetype, chunks: chunks.length };
}

export function deleteDocument(id) {
  db.prepare("DELETE FROM knowledge_chunks WHERE doc_id = ?").run(id);
  db.prepare("DELETE FROM knowledge_docs WHERE id = ?").run(id);
}

export function getAllDocuments() {
  return db.prepare("SELECT d.*, (SELECT COUNT(*) FROM knowledge_chunks WHERE doc_id = d.id) as chunk_count FROM knowledge_docs d ORDER BY d.created_at DESC").all();
}

export function searchKnowledge(query, maxResults = 5) {
  if (!query || !query.trim()) return [];
  const lower = query.toLowerCase();
  const words = lower.split(/\s+/).filter(w => w.length > 2);

  const allChunks = db.prepare("SELECT c.*, d.title as doc_title, d.filename FROM knowledge_chunks c JOIN knowledge_docs d ON d.id = c.doc_id").all();

  const results = allChunks.map(chunk => {
    const contentLower = chunk.content.toLowerCase();
    let score = 0;
    if (contentLower.includes(lower)) score += 3;
    for (const w of words) {
      const regex = new RegExp(w, 'gi');
      const matches = contentLower.match(regex);
      if (matches) score += matches.length * 0.5;
    }
    return { ...chunk, score };
  });

  results.sort((a, b) => b.score - a.score);
  return results.filter(r => r.score > 0).slice(0, maxResults);
}
