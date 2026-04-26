import { Router } from "express";
import { db } from "../db";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

function dateRange(query: Record<string, string | undefined>) {
  const from = query.from ?? new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const to   = query.to   ?? new Date().toISOString().slice(0, 10);
  return { from, to };
}

// GET /api/reports/daily?from=&to=&userId=
router.get("/daily", (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const { from, to } = dateRange(q);
  const effectiveUserId = req.auth!.role === "admin" ? (q.userId ?? null) : req.auth!.userId;

  const params: (string | null)[] = [from, to];
  let filter = "";
  if (effectiveUserId) { filter = "AND e.user_id = ?"; params.push(effectiveUserId); }

  const rows = db.prepare(`
    SELECT e.date,
           SUM(e.duration_minutes) as total_minutes,
           COUNT(*) as entry_count
    FROM time_entries e
    WHERE e.date >= ? AND e.date <= ? ${filter}
    GROUP BY e.date ORDER BY e.date DESC
  `).all(...params);
  res.json(rows);
});

// GET /api/reports/projects?from=&to=&userId=
router.get("/projects", (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const { from, to } = dateRange(q);
  const effectiveUserId = req.auth!.role === "admin" ? (q.userId ?? null) : req.auth!.userId;

  const params: (string | null)[] = [from, to];
  let filter = "";
  if (effectiveUserId) { filter = "AND e.user_id = ?"; params.push(effectiveUserId); }

  const rows = db.prepare(`
    SELECT p.id as project_id, p.name as project_name, p.color as project_color,
           SUM(e.duration_minutes) as total_minutes, COUNT(*) as entry_count
    FROM time_entries e JOIN projects p ON p.id = e.project_id
    WHERE e.date >= ? AND e.date <= ? ${filter}
    GROUP BY p.id ORDER BY total_minutes DESC
  `).all(...params);
  res.json(rows);
});

// GET /api/reports/team?from=&to=
// Returns rows: user_id, user_name, project_id, project_name, project_color, total_minutes, entry_count
// Admin sees all; members see only themselves (same shape, single member).
router.get("/team", (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const { from, to } = dateRange(q);
  const isAdmin = req.auth!.role === "admin";

  const params: string[] = [from, to];
  let filter = "";
  if (!isAdmin) { filter = "AND e.user_id = ?"; params.push(req.auth!.userId); }

  const rows = db.prepare(`
    SELECT u.id   as user_id,   u.name  as user_name,
           p.id   as project_id, p.name as project_name, p.color as project_color,
           SUM(e.duration_minutes) as total_minutes,
           COUNT(*) as entry_count
    FROM time_entries e
    JOIN users    u ON u.id = e.user_id
    JOIN projects p ON p.id = e.project_id
    WHERE e.date >= ? AND e.date <= ? ${filter}
    GROUP BY u.id, p.id
    ORDER BY u.name, total_minutes DESC
  `).all(...params);
  res.json(rows);
});

// GET /api/reports/dow?from=&to=&userId=
// Day-of-week totals. SQLite strftime('%w') → 0=Sun … 6=Sat.
router.get("/dow", (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const { from, to } = dateRange(q);
  const effectiveUserId = req.auth!.role === "admin" ? (q.userId ?? null) : req.auth!.userId;

  const params: (string | null)[] = [from, to];
  let filter = "";
  if (effectiveUserId) { filter = "AND e.user_id = ?"; params.push(effectiveUserId); }

  const rows = db.prepare(`
    SELECT CAST(strftime('%w', e.date) AS INTEGER) as dow,
           SUM(e.duration_minutes) as total_minutes,
           COUNT(*) as entry_count
    FROM time_entries e
    WHERE e.date >= ? AND e.date <= ? ${filter}
    GROUP BY dow ORDER BY dow
  `).all(...params);
  res.json(rows);
});

// GET /api/reports/export?from=&to=&userId= → CSV
router.get("/export", (req, res) => {
  const q = req.query as Record<string, string | undefined>;
  const { from, to } = dateRange(q);
  const effectiveUserId = req.auth!.role === "admin" ? (q.userId ?? null) : req.auth!.userId;

  const params: (string | null)[] = [from, to];
  let filter = "";
  if (effectiveUserId) { filter = "AND e.user_id = ?"; params.push(effectiveUserId); }

  const rows = db.prepare(`
    SELECT e.date, u.name as user_name, p.name as project_name,
           e.duration_minutes, e.note
    FROM time_entries e
    JOIN projects p ON p.id = e.project_id
    JOIN users    u ON u.id = e.user_id
    WHERE e.date >= ? AND e.date <= ? ${filter}
    ORDER BY e.date, u.name, p.name
  `).all(...params) as Array<{ date: string; user_name: string; project_name: string; duration_minutes: number; note: string }>;

  const header = "Date,User,Project,Hours,Minutes,Note\n";
  const lines = rows.map((r) =>
    [
      r.date,
      `"${r.user_name.replace(/"/g, '""')}"`,
      `"${r.project_name.replace(/"/g, '""')}"`,
      (r.duration_minutes / 60).toFixed(2),
      r.duration_minutes,
      `"${r.note.replace(/"/g, '""')}"`,
    ].join(",")
  );

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename="time-report-${from}-${to}.csv"`);
  res.send(header + lines.join("\n"));
});

export default router;
