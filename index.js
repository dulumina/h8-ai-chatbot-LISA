import "dotenv/config";
import express from "express";
import multer from "multer";
import bcrypt from "bcryptjs";
import path from "path";
import { fileURLToPath } from "url";
import db, { uuid, setupDatabase } from "./src/config/database.js";
import chatRouter from "./src/routes/chat.js";
import adminRouter from "./src/routes/admin.js";
import { retrieve, formatContext } from "./src/services/rag.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

setupDatabase();

const app = express();
const upload = multer({ limits: { fileSize: 20 * 1024 * 1024 } });

app.use(express.json());
app.use("/chat", express.static(path.join(__dirname, "public", "chat")));
app.use("/admin", express.static(path.join(__dirname, "public", "admin")));
app.use(express.static(path.join(__dirname, "public")));

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.slice(7);
  const session = db.prepare("SELECT * FROM sessions WHERE id = ?").get(token);
  if (!session) {
    return res.status(401).json({ error: "Invalid session" });
  }
  req.userId = session.user_id;
  req.sessionToken = token;
  next();
}

app.post("/api/register", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }
    if (username.length < 3) {
      return res.status(400).json({ error: "Username must be at least 3 characters" });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: "Password must be at least 4 characters" });
    }
    const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
    if (existing) {
      return res.status(409).json({ error: "Username already exists" });
    }
    const id = uuid();
    const password_hash = await bcrypt.hash(password, 10);
    db.prepare("INSERT INTO users (id, username, password_hash) VALUES (?, ?, ?)").run(id, username, password_hash);
    const token = uuid();
    db.prepare("INSERT INTO sessions (id, user_id) VALUES (?, ?)").run(token, id);
    const user = db.prepare("SELECT id, username, created_at FROM users WHERE id = ?").get(id);
    res.status(201).json({ token, user });
  } catch (e) {
    console.error("Register error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required" });
    }
    const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
    if (!user) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password" });
    }
    const token = uuid();
    db.prepare("INSERT INTO sessions (id, user_id) VALUES (?, ?)").run(token, user.id);
    res.json({ token, user: { id: user.id, username: user.username, created_at: user.created_at } });
  } catch (e) {
    console.error("Login error:", e);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.post("/api/logout", requireAuth, (req, res) => {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(req.sessionToken);
  res.json({ message: "Logged out" });
});

app.get("/api/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT id, username, created_at FROM users WHERE id = ?").get(req.userId);
  res.json({ user });
});

app.get("/api/conversations", requireAuth, (req, res) => {
  const conversations = db.prepare(`
    SELECT id, title, created_at, updated_at
    FROM conversations
    WHERE user_id = ?
    ORDER BY updated_at DESC
  `).all(req.userId);
  res.json({ conversations });
});

app.post("/api/conversations", requireAuth, (req, res) => {
  const id = uuid();
  const { title } = req.body || {};
  db.prepare("INSERT INTO conversations (id, user_id, title) VALUES (?, ?, ?)").run(id, req.userId, title || "New Chat");
  const conv = db.prepare("SELECT * FROM conversations WHERE id = ?").get(id);
  res.status(201).json({ conversation: conv });
});

app.delete("/api/conversations/:id", requireAuth, (req, res) => {
  const conv = db.prepare("SELECT * FROM conversations WHERE id = ? AND user_id = ?").get(req.params.id, req.userId);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  db.prepare("DELETE FROM conversations WHERE id = ?").run(req.params.id);
  res.json({ message: "Deleted" });
});

app.get("/api/conversations/:id/messages", requireAuth, (req, res) => {
  const conv = db.prepare("SELECT * FROM conversations WHERE id = ? AND user_id = ?").get(req.params.id, req.userId);
  if (!conv) return res.status(404).json({ error: "Conversation not found" });
  const messages = db.prepare(`
    SELECT id, role, content, file_data, file_mime_type, created_at
    FROM messages
    WHERE conversation_id = ?
    ORDER BY created_at ASC
  `).all(req.params.id);
  res.json({ messages });
});

app.post("/api/conversations/:id/messages", requireAuth, upload.single("file"), async (req, res) => {
  let userMsgId;
  try {
    const conv = db.prepare("SELECT * FROM conversations WHERE id = ? AND user_id = ?").get(req.params.id, req.userId);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });

    const text = req.body.text || "";
    const file = req.file;
    if (!text && !file) return res.status(400).json({ error: "Message text or file is required" });

    userMsgId = uuid();
    const fileData = file ? file.buffer.toString("base64") : null;
    const fileMimeType = file ? file.mimetype : null;

    db.prepare("INSERT INTO messages (id, conversation_id, role, content, file_data, file_mime_type) VALUES (?, ?, 'user', ?, ?, ?)").run(userMsgId, req.params.id, text || null, fileData, fileMimeType);

    if (text && conv.title === "New Chat") {
      const title = text.length > 50 ? text.substring(0, 50) + "..." : text;
      db.prepare("UPDATE conversations SET title = ? WHERE id = ?").run(title, req.params.id);
    }

    const historyMessages = db.prepare("SELECT role, content, file_data, file_mime_type FROM messages WHERE conversation_id = ? ORDER BY created_at ASC").all(req.params.id);

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const GEMINI_MODEL = process.env.GEMINI_AI_MODEL || "gemini-2.0-flash";

    const contents = historyMessages.map(msg => {
      const parts = [];
      if (msg.content) parts.push({ text: msg.content });
      if (msg.file_data) parts.push({ inlineData: { data: msg.file_data, mimeType: msg.file_mime_type } });
      return { role: msg.role, parts };
    });

    const ragResults = retrieve(text);
    const ragCtx = formatContext(ragResults);
    const sysInst = ragCtx
      ? `Jawab hanya menggunakan bahasa Indonesia.\n\n${ragCtx}`
      : "Jawab hanya menggunakan bahasa Indonesia.";

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: { temperature: 0.9, systemInstruction: sysInst },
    });

    const replyText = response.text;
    const modelMsgId = uuid();
    db.prepare("INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, 'model', ?)").run(modelMsgId, req.params.id, replyText);
    db.prepare("UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);

    const userMsg = db.prepare("SELECT * FROM messages WHERE id = ?").get(userMsgId);
    const modelMsg = db.prepare("SELECT * FROM messages WHERE id = ?").get(modelMsgId);
    res.status(201).json({ userMessage: userMsg, modelMessage: modelMsg });
  } catch (e) {
    console.error("Chat error:", e);
    const isQuota = e.status === 429 || (e.message && (e.message.includes("QUOTA_EXCEEDED") || e.message.includes('"code":429') || e.message.includes("RESOURCE_EXHAUSTED")));
    const friendlyMsg = isQuota
      ? "⚠️ Layanan AI sedang sibuk karena keterbatasan kuota. Silakan coba lagi nanti."
      : "⚠️ Terjadi kesalahan saat memproses pesan. Silakan coba lagi.";

    const modelMsgId = uuid();
    db.prepare("INSERT INTO messages (id, conversation_id, role, content) VALUES (?, ?, 'model', ?)").run(modelMsgId, req.params.id, friendlyMsg);
    db.prepare("UPDATE conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(req.params.id);

    const userMsg = db.prepare("SELECT * FROM messages WHERE id = ?").get(userMsgId);
    const modelMsg = db.prepare("SELECT * FROM messages WHERE id = ?").get(modelMsgId);
    res.status(201).json({ userMessage: userMsg, modelMessage: modelMsg });
  }
});

app.use("/api/chat", chatRouter);
app.use("/api/admin", adminRouter);

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`🚀 LISA Chatbot siap di http://localhost:${PORT}`));
