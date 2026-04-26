/**
 * Seed script: creates an admin user and some sample projects.
 * Run with: npm run seed
 */
import "./db"; // ensure tables created
import { db } from "./db";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";

const now = new Date().toISOString();

// Admin user
const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get("admin@example.com");
if (!existingAdmin) {
  db.prepare(
    "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(
    randomUUID(),
    "admin@example.com",
    "Admin User",
    bcrypt.hashSync("password123", 10),
    "admin",
    now
  );
  console.log("Created admin@example.com / password123");
} else {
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
  const exists = db.prepare("SELECT id FROM projects WHERE name = ?").get(p.name);
  if (!exists) {
    db.prepare("INSERT INTO projects (id, name, color, archived, created_at) VALUES (?, ?, ?, 0, ?)")
      .run(randomUUID(), p.name, p.color, now);
    console.log(`Created project: ${p.name}`);
  }
}

console.log("Seed complete.");
