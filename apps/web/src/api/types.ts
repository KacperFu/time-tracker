export interface User {
  id: string;
  email: string;
  name: string;
  role: "admin" | "member";
}

export interface Project {
  id: string;
  name: string;
  color: string;
  archived: 0 | 1;
  created_at: string;
}

export interface TimeEntry {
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

export interface DailyReport {
  date: string;
  total_minutes: number;
  entry_count: number;
}

export interface ProjectReport {
  project_id: string;
  project_name: string;
  project_color: string;
  total_minutes: number;
  entry_count: number;
}

/** One row from /api/reports/team — user + project breakdown */
export interface TeamReportRow {
  user_id: string;
  user_name: string;
  project_id: string;
  project_name: string;
  project_color: string;
  total_minutes: number;
  entry_count: number;
}

/** Aggregated per-member view (computed client-side from TeamReportRow[]) */
export interface MemberSummary {
  user_id: string;
  user_name: string;
  total_minutes: number;
  projects: ProjectReport[];
}

export interface DowReport {
  dow: number; // 0=Sunday … 6=Saturday
  total_minutes: number;
  entry_count: number;
}

export const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DOW_LABELS_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type TaskStatus   = "todo" | "in_progress" | "review" | "done" | "cancelled";
export type TaskPriority = "low"  | "medium"      | "high"   | "critical";

export interface Task {
  id:                string;
  name:              string;
  assignee_id:       string | null;
  assignee_name:     string | null;
  status:            TaskStatus;
  priority:          TaskPriority;
  description:       string;
  notes:             string;
  project_id:        string | null;
  project_name:      string | null;
  project_color:     string | null;
  deadline:          string | null;
  phase:             string;
  stage:             string;
  estimated_minutes: number | null;
  start_date:        string | null;
  end_date:          string | null;
  created_at:        string;
  updated_at:        string;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Parse user-typed duration strings: "2h30m", "1.5", "90m", "2h", "90" → minutes */
export function parseDuration(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;

  // "Xh Ym" or "XhYm"
  const hm = s.match(/^(\d+(?:\.\d+)?)h\s*(\d+)m?$/);
  if (hm) return Math.round(parseFloat(hm[1]!) * 60) + parseInt(hm[2]!, 10);

  // "Xh"
  const h = s.match(/^(\d+(?:\.\d+)?)h$/);
  if (h) return Math.round(parseFloat(h[1]!) * 60);

  // "Xm"
  const m = s.match(/^(\d+)m?$/);
  if (m) return parseInt(m[1]!, 10);

  // decimal hours "1.5"
  const dec = s.match(/^(\d+\.\d+)$/);
  if (dec) return Math.round(parseFloat(dec[1]!) * 60);

  return null;
}
