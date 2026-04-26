import { Router } from "express";
import bcrypt from "bcryptjs";
import { db } from "../db";
import { requireAuth, signToken } from "../middleware/auth";
import { randomUUID } from "crypto";

const router = Router();

// POST /api/auth/register
router.post("/register", (req, res) => {
  const { email, name, password, role } = req.body as {
    email?: string;
    name?: string;
    password?: string;
    role?: string;
  };

  if (!email || !name || !password) {
    res.status(400).json({ error: "email, name and password are required" });
    return;
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  // First user ever becomes admin automatically
  const count = (db.prepare("SELECT COUNT(*) as n FROM users").get() as { n: number }).n;
  const assignedRole = count === 0 ? "admin" : (role === "admin" ? "admin" : "member");

  const hash = bcrypt.hashSync(password, 10);
  const id = randomUUID();
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, email.toLowerCase().trim(), name.trim(), hash, assignedRole, now);

  const user = { id, email: email.toLowerCase().trim(), name: name.trim(), role: assignedRole };
  res.json({ token: signToken({ userId: id, role: assignedRole }), user });
});

// POST /api/auth/login
router.post("/login", (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }

  const user = db
    .prepare("SELECT id, email, name, role, password_hash FROM users WHERE email = ?")
    .get(email.toLowerCase().trim()) as
    | { id: string; email: string; name: string; role: string; password_hash: string }
    | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const { password_hash: _ph, ...safeUser } = user;
  res.json({ token: signToken({ userId: user.id, role: user.role }), user: safeUser });
});

// GET /api/auth/me
router.get("/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT id, email, name, role FROM users WHERE id = ?")
    .get(req.auth!.userId) as { id: string; email: string; name: string; role: string } | undefined;

  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(user);
});

// GET /api/auth/users (admin only — list team members)
router.get("/users", requireAuth, (_req, res) => {
  const users = db.prepare("SELECT id, email, name, role, created_at FROM users ORDER BY name").all();
  res.json(users);
});

export default router;
