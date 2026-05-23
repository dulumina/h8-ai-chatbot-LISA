import db, { uuid } from "../config/database.js";

const SERVICES = [
  { id: "ktp", name: "Pembuatan e-KTP" },
  { id: "kk", name: "Pembuatan Kartu Keluarga" },
  { id: "akta", name: "Akta Kelahiran" },
  { id: "izin_usaha", name: "Izin Usaha Mikro" },
  { id: "pindah", name: "Surat Pindah" },
];

export function getAvailableServices() {
  return SERVICES;
}

export function getServiceName(serviceId) {
  const s = SERVICES.find(s => s.id === serviceId);
  return s ? s.name : serviceId;
}

export function generateQueueNumber(date, serviceType) {
  const prefix = `${serviceType.toUpperCase().slice(0, 3)}`;
  const count = db.prepare("SELECT COUNT(*) as count FROM appointments WHERE appointment_date = ? AND service_type = ?").get(date, serviceType);
  return `${prefix}-${String(count.count + 1).padStart(3, "0")}`;
}

export function createAppointment({ warga_name, warga_phone, nik, service_type, appointment_date }) {
  const id = uuid();
  const queueNumber = generateQueueNumber(appointment_date, service_type);
  db.prepare(`
    INSERT INTO appointments (id, warga_name, warga_phone, nik, service_type, appointment_date, queue_number, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed')
  `).run(id, warga_name || "Warga", warga_phone || null, nik || null, service_type, appointment_date, queueNumber);
  return db.prepare("SELECT * FROM appointments WHERE id = ?").get(id);
}

export function getAppointmentsByDate(date) {
  return db.prepare("SELECT * FROM appointments WHERE appointment_date = ? ORDER BY queue_number").all(date);
}

export function getAllAppointments() {
  return db.prepare("SELECT * FROM appointments ORDER BY created_at DESC").all();
}

export function cancelAppointment(id) {
  db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(id);
  return db.prepare("SELECT * FROM appointments WHERE id = ?").get(id);
}
