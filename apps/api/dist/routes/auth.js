"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const crypto_1 = require("crypto");
const router = (0, express_1.Router)();
// POST /api/auth/register
router.post("/register", (req, res) => {
    const { email, name, password, role } = req.body;
    if (!email || !name || !password) {
        res.status(400).json({ error: "email, name and password are required" });
        return;
    }
    const existing = db_1.db.prepare("SELECT id FROM users WHERE email = ?").get(email);
    if (existing) {
        res.status(409).json({ error: "Email already in use" });
        return;
    }
    // First user ever becomes admin automatically
    const count = db_1.db.prepare("SELECT COUNT(*) as n FROM users").get().n;
    const assignedRole = count === 0 ? "admin" : (role === "admin" ? "admin" : "member");
    const hash = bcryptjs_1.default.hashSync(password, 10);
    const id = (0, crypto_1.randomUUID)();
    const now = new Date().toISOString();
    db_1.db.prepare("INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, email.toLowerCase().trim(), name.trim(), hash, assignedRole, now);
    const user = { id, email: email.toLowerCase().trim(), name: name.trim(), role: assignedRole };
    res.json({ token: (0, auth_1.signToken)({ userId: id, role: assignedRole }), user });
});
// POST /api/auth/login
router.post("/login", (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        res.status(400).json({ error: "email and password are required" });
        return;
    }
    const user = db_1.db
        .prepare("SELECT id, email, name, role, password_hash FROM users WHERE email = ?")
        .get(email.toLowerCase().trim());
    if (!user || !bcryptjs_1.default.compareSync(password, user.password_hash)) {
        res.status(401).json({ error: "Invalid credentials" });
        return;
    }
    const { password_hash: _ph, ...safeUser } = user;
    res.json({ token: (0, auth_1.signToken)({ userId: user.id, role: user.role }), user: safeUser });
});
// GET /api/auth/me
router.get("/me", auth_1.requireAuth, (req, res) => {
    const user = db_1.db
        .prepare("SELECT id, email, name, role FROM users WHERE id = ?")
        .get(req.auth.userId);
    if (!user) {
        res.status(404).json({ error: "User not found" });
        return;
    }
    res.json(user);
});
// GET /api/auth/users (admin only — list team members)
router.get("/users", auth_1.requireAuth, (_req, res) => {
    const users = db_1.db.prepare("SELECT id, email, name, role, created_at FROM users ORDER BY name").all();
    res.json(users);
});
exports.default = router;
