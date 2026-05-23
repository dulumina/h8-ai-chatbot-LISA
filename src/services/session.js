import db, { uuid } from "../config/database.js";

export function getOrCreateSession(sessionId) {
  if (sessionId) {
    const existing = db.prepare("SELECT * FROM chat_sessions WHERE id = ?").get(sessionId);
    if (existing) return existing;
  }
  const id = sessionId || uuid();
  db.prepare("INSERT INTO chat_sessions (id) VALUES (?)").run(id);
  return db.prepare("SELECT * FROM chat_sessions WHERE id = ?").get(id);
}

export function updateSession(sessionId, updates) {
  const fields = [];
  const values = [];
  if (updates.state !== undefined) { fields.push("state = ?"); values.push(updates.state); }
  if (updates.context !== undefined) { fields.push("context = ?"); values.push(JSON.stringify(updates.context)); }
  if (updates.warga_name !== undefined) { fields.push("warga_name = ?"); values.push(updates.warga_name); }
  fields.push("updated_at = CURRENT_TIMESTAMP");
  values.push(sessionId);
  db.prepare(`UPDATE chat_sessions SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  return db.prepare("SELECT * FROM chat_sessions WHERE id = ?").get(sessionId);
}

export function getContext(session) {
  try {
    return JSON.parse(session.context);
  } catch {
    return {};
  }
}

export function resetSession(sessionId) {
  return updateSession(sessionId, { state: "idle", context: {} });
}
