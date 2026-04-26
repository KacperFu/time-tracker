"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const auth_1 = require("../middleware/auth");
const crypto_1 = require("crypto");
const router = (0, express_1.Router)();
router.use(auth_1.requireAuth);
const SELECT_TASKS = `
  SELECT t.*,
         u.name  AS assignee_name,
         p.name  AS project_name,
         p.color AS project_color
  FROM tasks t
  LEFT JOIN users    u ON u.id = t.assignee_id
  LEFT JOIN projects p ON p.id = t.project_id
`;
// GET /api/tasks?status=&projectId=&assigneeId=
router.get("/", (req, res) => {
    const { status, projectId, assigneeId } = req.query;
    const conditions = [];
    const params = [];
    if (status) {
        conditions.push("t.status = ?");
        params.push(status);
    }
    if (projectId) {
        conditions.push("t.project_id = ?");
        params.push(projectId);
    }
    if (assigneeId) {
        conditions.push("t.assignee_id = ?");
        params.push(assigneeId);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const rows = db_1.db
        .prepare(`${SELECT_TASKS}${where} ORDER BY t.created_at ASC`)
        .all(...params);
    res.json(rows);
});
// POST /api/tasks
router.post("/", (req, res) => {
    const id = (0, crypto_1.randomUUID)();
    const now = new Date().toISOString();
    const { name = "New task", assigneeId, status = "todo", priority = "medium", description = "", notes = "", projectId, deadline, phase = "", stage = "", estimatedMinutes, startDate, endDate, } = req.body;
    db_1.db.prepare(`
    INSERT INTO tasks
      (id, name, assignee_id, status, priority, description, notes,
       project_id, deadline, phase, stage, estimated_minutes,
       start_date, end_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, name, assigneeId ?? null, status, priority, description, notes, projectId ?? null, deadline ?? null, phase, stage, estimatedMinutes ?? null, startDate ?? null, endDate ?? null, now, now);
    const row = db_1.db.prepare(`${SELECT_TASKS} WHERE t.id = ?`).get(id);
    res.status(201).json(row);
});
// PATCH /api/tasks/:id  — partial update, any combination of fields
router.patch("/:id", (req, res) => {
    const existing = db_1.db.prepare("SELECT id FROM tasks WHERE id = ?").get(req.params.id);
    if (!existing) {
        res.status(404).json({ error: "Not found" });
        return;
    }
    const now = new Date().toISOString();
    const body = req.body;
    const colMap = {
        name: "name",
        assigneeId: "assignee_id",
        status: "status",
        priority: "priority",
        description: "description",
        notes: "notes",
        projectId: "project_id",
        deadline: "deadline",
        phase: "phase",
        stage: "stage",
        estimatedMinutes: "estimated_minutes",
        startDate: "start_date",
        endDate: "end_date",
    };
    for (const [jsKey, colName] of Object.entries(colMap)) {
        if (jsKey in body) {
            const val = body[jsKey] ?? null;
            db_1.db.prepare(`UPDATE tasks SET ${colName} = ?, updated_at = ? WHERE id = ?`)
                .run(val, now, req.params.id);
        }
    }
    const row = db_1.db
        .prepare(`${SELECT_TASKS} WHERE t.id = ?`)
        .get(req.params.id);
    res.json(row);
});
// DELETE /api/tasks/:id
router.delete("/:id", (req, res) => {
    const existing = db_1.db.prepare("SELECT id FROM tasks WHERE id = ?").get(req.params.id);
    if (!existing) {
        res.status(404).json({ error: "Not found" });
        return;
    }
    db_1.db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
    res.status(204).end();
});
exports.default = router;
