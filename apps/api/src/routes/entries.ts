import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";
import { randomUUID } from "crypto";

const router = Router();
router.use(requireAuth);

interface EntryRow {
  id: string;
  user_id: string;
  project_id: string;
  date: string;
  duration_minutes: number;
  note: string;
  created_at: string;
  updated_at: string;
  project_name: string;
  project_color: string;
  user_name: string;
}

const SELECT_ENTRIES = `
  SELECT e.*, p.name as project_name, p.color as project_color, u.name as user_name
  FROM time_entries e
  JOIN projects p ON p.id = e.project_id
  JOIN users u ON u.id = e.user_id
`;

// GET /api/entries?date=&from=&to=&userId=&projectId=
router.get("/", (req, res) => {
  const { date, from, to, userId, projectId } = req.query as Record<string, string | undefined>;
  const authUserId = req.auth!.userId;
  const authRole = req.auth!.role;

  // Non-admins can only see their own entries
  const effectiveUserId = authRole === "admin" ? (userId ?? null) : authUserId;

  const conditions: string[] = [];
  const params: (string | null)[] = [];

  if (effectiveUserId) { conditions.push("e.user_id = ?"); params.push(effectiveUserId); }
  if (projectId)       { conditions.push("e.project_id = ?"); params.push(projectId); }
  if (date)            { conditions.push("e.date = ?"); params.push(date); }
  if (from)            { conditions.push("e.date >= ?"); params.push(from); }
  if (to)              { conditions.push("e.date <= ?"); params.push(to); }

  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
  const rows = db.prepare(`${SELECT_ENTRIES}${where} ORDER BY e.date DESC, e.created_at ASC`).all(...params) as unknown as EntryRow[];
  res.json(rows);
});

// POST /api/entries
router.post("/", (req, res) => {
  const { projectId, date, durationMinutes, note } = req.body as {
    projectId?: string;
    date?: string;
    durationMinutes?: number;
    note?: string;
  };

  if (!projectId || !date || !durationMinutes) {
    res.status(400).json({ error: "projectId, date and durationMinutes are required" });
    return;
  }
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    res.status(400).json({ error: "durationMinutes must be a positive integer" });
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: "date must be YYYY-MM-DD" });
    return;
  }

  const project = db.prepare("SELECT id FROM projects WHERE id = ? AND archived = 0").get(projectId);
  if (!project) { res.status(404).json({ error: "Project not found or archived" }); return; }

  const id = randomUUID();
  const now = new Date().toISOString();
  const userId = req.auth!.userId;

  db.prepare(
    "INSERT INTO time_entries (id, user_id, project_id, date, duration_minutes, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(id, userId, projectId, date, durationMinutes, note?.trim() ?? "", now, now);

  const row = db.prepare(`${SELECT_ENTRIES} WHERE e.id = ?`).get(id) as unknown as EntryRow;
  res.status(201).json(row);
});

// PATCH /api/entries/:id
router.patch("/:id", (req, res) => {
  const entry = db
    .prepare("SELECT user_id FROM time_entries WHERE id = ?")
    .get(req.params.id) as { user_id: string } | undefined;

  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const isOwner = entry.user_id === req.auth!.userId;
  const isAdmin = req.auth!.role === "admin";
  if (!isOwner && !isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }

  const { projectId, date, durationMinutes, note } = req.body as {
    projectId?: string;
    date?: string;
    durationMinutes?: number;
    note?: string;
  };

  const now = new Date().toISOString();
  if (projectId !== undefined)
    db.prepare("UPDATE time_entries SET project_id = ?, updated_at = ? WHERE id = ?").run(projectId, now, req.params.id);
  if (date !== undefined)
    db.prepare("UPDATE time_entries SET date = ?, updated_at = ? WHERE id = ?").run(date, now, req.params.id);
  if (durationMinutes !== undefined)
    db.prepare("UPDATE time_entries SET duration_minutes = ?, updated_at = ? WHERE id = ?").run(durationMinutes, now, req.params.id);
  if (note !== undefined)
    db.prepare("UPDATE time_entries SET note = ?, updated_at = ? WHERE id = ?").run(note.trim(), now, req.params.id);

  const row = db.prepare(`${SELECT_ENTRIES} WHERE e.id = ?`).get(req.params.id) as unknown as EntryRow;
  res.json(row);
});

// DELETE /api/entries/:id
router.delete("/:id", (req, res) => {
  const entry = db
    .prepare("SELECT user_id FROM time_entries WHERE id = ?")
    .get(req.params.id) as { user_id: string } | undefined;

  if (!entry) { res.status(404).json({ error: "Not found" }); return; }

  const isOwner = entry.user_id === req.auth!.userId;
  const isAdmin = req.auth!.role === "admin";
  if (!isOwner && !isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }

  db.prepare("DELETE FROM time_entries WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

export default router;
