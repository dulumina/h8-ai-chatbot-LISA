import db, { uuid } from "../config/database.js";

export function generateTicketNumber() {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const prefix = `LISA-${yy}${mm}-`;
  const last = db.prepare("SELECT ticket_number FROM reports WHERE ticket_number LIKE ? ORDER BY created_at DESC LIMIT 1").all(`${prefix}%`);
  let seq = 1;
  if (last.length > 0) {
    const lastNum = parseInt(last[0].ticket_number.split("-").pop(), 10);
    if (!isNaN(lastNum)) seq = lastNum + 1;
  }
  return `${prefix}${String(seq).padStart(3, "0")}`;
}

export function createReport({ description, location, location_lat, location_lng, severity, photo_data, photo_mime_type, warga_name, warga_phone }) {
  const id = uuid();
  const ticketNumber = generateTicketNumber();
  db.prepare(`
    INSERT INTO reports (id, ticket_number, warga_name, warga_phone, description, location, location_lat, location_lng, severity, photo_data, photo_mime_type, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'diterima')
  `).run(id, ticketNumber, warga_name || "Anonim", warga_phone || null, description, location || null, location_lat || null, location_lng || null, severity || null, photo_data || null, photo_mime_type || null);
  return db.prepare("SELECT * FROM reports WHERE id = ?").get(id);
}

export function getReportByTicket(ticketNumber) {
  return db.prepare("SELECT * FROM reports WHERE ticket_number = ?").get(ticketNumber);
}

export function getAllReports(status) {
  if (status) {
    return db.prepare("SELECT * FROM reports WHERE status = ? ORDER BY created_at DESC").all(status);
  }
  return db.prepare("SELECT * FROM reports ORDER BY created_at DESC").all();
}

export function updateReportStatus(id, status, assigned_to, notes) {
  const fields = ["status = ?", "updated_at = CURRENT_TIMESTAMP"];
  const values = [status];
  if (assigned_to !== undefined) { fields.push("assigned_to = ?"); values.push(assigned_to); }
  if (notes !== undefined) { fields.push("notes = ?"); values.push(notes); }
  values.push(id);
  db.prepare(`UPDATE reports SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  return db.prepare("SELECT * FROM reports WHERE id = ?").get(id);
}

export function getReportStats() {
  const total = db.prepare("SELECT COUNT(*) as count FROM reports").get();
  const diterima = db.prepare("SELECT COUNT(*) as count FROM reports WHERE status = 'diterima'").get();
  const diproses = db.prepare("SELECT COUNT(*) as count FROM reports WHERE status = 'diproses'").get();
  const ditugaskan = db.prepare("SELECT COUNT(*) as count FROM reports WHERE status = 'ditugaskan'").get();
  const selesai = db.prepare("SELECT COUNT(*) as count FROM reports WHERE status = 'selesai'").get();
  return { total: total.count, diterima: diterima.count, diproses: diproses.count, ditugaskan: ditugaskan.count, selesai: selesai.count };
}
