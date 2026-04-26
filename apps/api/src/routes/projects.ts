import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";
import { randomUUID } from "crypto";

const router = Router();

router.use(requireAuth);

// GET /api/projects?includeArchived=true
router.get("/", (req, res) => {
  const includeArchived = req.query.includeArchived === "true";
  const rows = db
    .prepare(
      `SELECT id, name, color, archived, created_at FROM projects
       WHERE (? OR archived = 0) ORDER BY name`
    )
    .all(includeArchived ? 1 : 0);
  res.json(rows);
});

// POST /api/projects
router.post("/", (req, res) => {
  const { name, color } = req.body as { name?: string; color?: string };
  if (!name?.trim()) { res.status(400).json({ error: "name is required" }); return; }

  const id = randomUUID();
  const now = new Date().toISOString();
  db.prepare("INSERT INTO projects (id, name, color, archived, created_at) VALUES (?, ?, ?, 0, ?)")
    .run(id, name.trim(), color ?? "#3b82f6", now);

  res.status(201).json(db.prepare("SELECT * FROM projects WHERE id = ?").get(id));
});

// PATCH /api/projects/:id
router.patch("/:id", (req, res) => {
  const { name, color, archived } = req.body as {
    name?: string;
    color?: string;
    archived?: boolean;
  };
  const proj = db.prepare("SELECT id FROM projects WHERE id = ?").get(req.params.id);
  if (!proj) { res.status(404).json({ error: "Not found" }); return; }

  if (name !== undefined)
    db.prepare("UPDATE projects SET name = ? WHERE id = ?").run(name.trim(), req.params.id);
  if (color !== undefined)
    db.prepare("UPDATE projects SET color = ? WHERE id = ?").run(color, req.params.id);
  if (archived !== undefined)
    db.prepare("UPDATE projects SET archived = ? WHERE id = ?").run(archived ? 1 : 0, req.params.id);

  res.json(db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id));
});

// DELETE /api/projects/:id — hard delete only if no entries reference it
router.delete("/:id", (req, res) => {
  const count = (
    db.prepare("SELECT COUNT(*) as n FROM time_entries WHERE project_id = ?").get(req.params.id) as
      | { n: number }
      | undefined
  )?.n ?? 0;

  if (count > 0) {
    res.status(409).json({ error: "Cannot delete project with existing entries — archive it instead" });
    return;
  }
  db.prepare("DELETE FROM projects WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

export default router;
