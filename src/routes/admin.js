import { Router } from "express";
import multer from "multer";
import path from "path";
import bcrypt from "bcryptjs";
import db, { uuid } from "../config/database.js";
import { requireAdmin } from "../middleware/adminAuth.js";
import { getAllFaq, createFaq, updateFaq, deleteFaq } from "../services/faq.js";
import { getAllReports, updateReportStatus, getReportStats } from "../services/report.js";
import { getAllAppointments } from "../services/appointment.js";
import { addDocument, deleteDocument, getAllDocuments } from "../services/knowledge.js";
import { invalidateCache } from "../services/rag.js";

const upload = multer({ limits: { fileSize: 20 * 1024 * 1024 } });

const router = Router();

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username dan password wajib diisi" });
    }
    let admin = db.prepare("SELECT * FROM admin_users WHERE username = ?").get(username);
    if (!admin) {
      const hash = await bcrypt.hash("admin123", 10);
      const id = uuid();
      db.prepare("INSERT INTO admin_users (id, username, password_hash, nama, dinas) VALUES (?, ?, ?, ?, ?)").run(id, "admin", hash, "Admin Utama", "Sekretariat");
      admin = db.prepare("SELECT * FROM admin_users WHERE username = ?").get("admin");
    }
    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Username atau password salah" });
    }
    const token = uuid();
    db.prepare("INSERT INTO sessions (id, user_id) VALUES (?, ?)").run(token, admin.id);
    res.json({ token, admin: { id: admin.id, username: admin.username, nama: admin.nama, dinas: admin.dinas } });
  } catch (e) {
    console.error("Admin login error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/me", requireAdmin, (req, res) => {
  res.json({ admin: req.adminUser });
});

router.get("/reports", requireAdmin, (req, res) => {
  const { status } = req.query;
  const reports = getAllReports(status || null);
  res.json({ reports });
});

router.patch("/reports/:id", requireAdmin, (req, res) => {
  const { status, assigned_to, notes } = req.body;
  const validStatuses = ["diterima", "diproses", "ditugaskan", "selesai", "ditolak"];
  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ error: "Status tidak valid" });
  }
  const report = updateReportStatus(req.params.id, status, assigned_to, notes);
  if (!report) {
    return res.status(404).json({ error: "Laporan tidak ditemukan" });
  }
  res.json({ report });
});

router.get("/faqs", requireAdmin, (req, res) => {
  const faqs = getAllFaq();
  res.json({ faqs });
});

router.post("/faqs", requireAdmin, (req, res) => {
  const { kategori, pertanyaan, jawaban } = req.body;
  if (!kategori || !pertanyaan || !jawaban) {
    return res.status(400).json({ error: "kategori, pertanyaan, dan jawaban wajib diisi" });
  }
  const faq = createFaq(kategori, pertanyaan, jawaban);
  res.status(201).json({ faq });
});

router.put("/faqs/:id", requireAdmin, (req, res) => {
  const faq = updateFaq(req.params.id, req.body);
  if (!faq) return res.status(404).json({ error: "FAQ tidak ditemukan" });
  res.json({ faq });
});

router.delete("/faqs/:id", requireAdmin, (req, res) => {
  deleteFaq(req.params.id);
  res.json({ message: "FAQ dihapus" });
});

router.get("/stats", requireAdmin, (req, res) => {
  const reportStats = getReportStats();
  const totalFaqs = db.prepare("SELECT COUNT(*) as count FROM faqs").get().count;
  const totalAppointments = db.prepare("SELECT COUNT(*) as count FROM appointments").get().count;
  const chatsToday = db.prepare("SELECT COUNT(*) as count FROM chat_sessions WHERE date(updated_at) = date('now')").get().count;
  res.json({ reports: reportStats, faqs: totalFaqs, appointments: totalAppointments, chats_today: chatsToday });
});

router.get("/appointments", requireAdmin, (req, res) => {
  const appointments = getAllAppointments();
  res.json({ appointments });
});

router.get("/knowledge", requireAdmin, (req, res) => {
  const docs = getAllDocuments();
  res.json({ docs });
});

router.post("/knowledge", requireAdmin, (req, res) => {
  const { title, content, filename } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: "Title dan content wajib diisi" });
  }
  const doc = addDocument(title, filename || 'paste.txt', content);
  invalidateCache();
  res.status(201).json({ doc });
});

router.post("/knowledge/upload", requireAdmin, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "File wajib diupload" });

    const title = req.body.title || req.file.originalname.replace(/\.[^/.]+$/, "");
    let content;
    const ext = path.extname(req.file.originalname).toLowerCase();

    if (ext === '.txt' || req.file.mimetype === 'text/plain') {
      content = req.file.buffer.toString('utf-8');
    } else {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const model = process.env.GEMINI_AI_MODEL || "gemini-2.0-flash";
      const base64 = req.file.buffer.toString("base64");

      const response = await ai.models.generateContent({
        model,
        contents: [{
          role: "user",
          parts: [
            { text: "Ekstrak seluruh teks dari dokumen ini. Kembalikan hanya teks aslinya, tanpa tambahan komentar." },
            { inlineData: { data: base64, mimeType: req.file.mimetype } },
          ],
        }],
      });
      content = response.text;
    }

    if (!content || !content.trim()) {
      return res.status(400).json({ error: "Tidak bisa mengekstrak teks dari file" });
    }

    const doc = addDocument(title, req.file.originalname, content);
    invalidateCache();
    res.status(201).json({ doc });
  } catch (e) {
    console.error("Upload error:", e);
    res.status(500).json({ error: "Gagal memproses file: " + e.message });
  }
});

router.delete("/knowledge/:id", requireAdmin, (req, res) => {
  deleteDocument(req.params.id);
  invalidateCache();
  res.json({ message: "Dokumen dihapus" });
});

export default router;
