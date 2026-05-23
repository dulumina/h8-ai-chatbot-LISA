import db from "../config/database.js";

export function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const token = authHeader.slice(7);
  const session = db.prepare("SELECT * FROM sessions WHERE id = ?").get(token);
  if (!session) {
    return res.status(401).json({ error: "Invalid session" });
  }
  const admin = db.prepare("SELECT * FROM admin_users WHERE id = ?").get(session.user_id);
  if (!admin) {
    return res.status(401).json({ error: "Admin not found" });
  }
  req.adminUser = admin;
  next();
}
