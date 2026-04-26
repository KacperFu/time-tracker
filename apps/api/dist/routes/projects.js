"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const crypto_1 = require("crypto");
const router = (0, express_1.Router)();
router.use(auth_1.requireAuth);
// GET /api/projects?includeArchived=true
router.get("/", (req, res) => {
    const includeArchived = req.query.includeArchived === "true";
    const rows = db_1.db
        .prepare(`SELECT id, name, color, archived, created_at FROM projects
       WHERE (? OR archived = 0) ORDER BY name`)
        .all(includeArchived ? 1 : 0);
    res.json(rows);
});
// POST /api/projects
router.post("/", (req, res) => {
    const { name, color } = req.body;
    if (!name?.trim()) {
        res.status(400).json({ error: "name is required" });
        return;
    }
    const id = (0, crypto_1.randomUUID)();
    const now = new Date().toISOString();
    db_1.db.prepare("INSERT INTO projects (id, name, color, archived, created_at) VALUES (?, ?, ?, 0, ?)")
        .run(id, name.trim(), color ?? "#3b82f6", now);
    res.status(201).json(db_1.db.prepare("SELECT * FROM projects WHERE id = ?").get(id));
});
// PATCH /api/projects/:id
router.patch("/:id", (req, res) => {
    const { name, color, archived } = req.body;
    const proj = db_1.db.prepare("SELECT id FROM projects WHERE id = ?").get(req.params.id);
    if (!proj) {
        res.status(404).json({ error: "Not found" });
        return;
    }
    if (name !== undefined)
        db_1.db.prepare("UPDATE projects SET name = ? WHERE id = ?").run(name.trim(), req.params.id);
    if (color !== undefined)
        db_1.db.prepare("UPDATE projects SET color = ? WHERE id = ?").run(color, req.params.id);
    if (archived !== undefined)
        db_1.db.prepare("UPDATE projects SET archived = ? WHERE id = ?").run(archived ? 1 : 0, req.params.id);
    res.json(db_1.db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id));
});
// DELETE /api/projects/:id — hard delete only if no entries reference it
router.delete("/:id", (req, res) => {
    const count = db_1.db.prepare("SELECT COUNT(*) as n FROM time_entries WHERE project_id = ?").get(req.params.id)?.n ?? 0;
    if (count > 0) {
        res.status(409).json({ error: "Cannot delete project with existing entries — archive it instead" });
        return;
    }
    db_1.db.prepare("DELETE FROM projects WHERE id = ?").run(req.params.id);
    res.status(204).end();
});
exports.default = router;
