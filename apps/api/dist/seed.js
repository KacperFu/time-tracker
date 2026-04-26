"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Seed script: creates an admin user and some sample projects.
 * Run with: npm run seed
 */
require("./db"); // ensure tables created
const db_1 = require("./db");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = require("crypto");
const now = new Date().toISOString();
// Admin user
const existingAdmin = db_1.db.prepare("SELECT id FROM users WHERE email = ?").get("admin@example.com");
if (!existingAdmin) {
    db_1.db.prepare("INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)").run((0, crypto_1.randomUUID)(), "admin@example.com", "Admin User", bcryptjs_1.default.hashSync("password123", 10), "admin", now);
    console.log("Created admin@example.com / password123");
}
else {
    console.log("Admin user already exists");
}
// Sample projects
const projects = [
    { name: "Internal", color: "#6366f1" },
    { name: "Client A", color: "#10b981" },
    { name: "Client B", color: "#f59e0b" },
    { name: "R&D", color: "#ec4899" },
];
for (const p of projects) {
    const exists = db_1.db.prepare("SELECT id FROM projects WHERE name = ?").get(p.name);
    if (!exists) {
        db_1.db.prepare("INSERT INTO projects (id, name, color, archived, created_at) VALUES (?, ?, ?, 0, ?)")
            .run((0, crypto_1.randomUUID)(), p.name, p.color, now);
        console.log(`Created project: ${p.name}`);
    }
}
console.log("Seed complete.");
