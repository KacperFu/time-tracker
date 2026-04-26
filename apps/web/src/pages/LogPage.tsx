import { useEffect, useState } from "react";
import type { Project, TimeEntry } from "@/api/types";
import { formatDuration } from "@/api/types";
import { api } from "@/api/client";
import { EntryForm } from "@/components/EntryForm";

function today() {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

function prevDay(d: string) {
  const dt = new Date(d + "T00:00:00");
  dt.setDate(dt.getDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function nextDay(d: string) {
  const dt = new Date(d + "T00:00:00");
  dt.setDate(dt.getDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function LogPage() {
  const [date, setDate] = useState(today());
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<Project[]>("/projects").then(setProjects).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get<TimeEntry[]>("/entries", { date })
      .then(setEntries)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [date]);

  const total = entries.reduce((s, e) => s + e.duration_minutes, 0);
  const isToday = date === today();

  async function deleteEntry(id: string) {
    if (!confirm("Delete this entry?")) return;
    await api.delete(`/entries/${id}`);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function onSaved(saved: TimeEntry) {
    if (editingEntry) {
      setEntries((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
      setEditingEntry(null);
    } else {
      setEntries((prev) => [...prev, saved]);
      setShowForm(false);
    }
  }

  return (
    <div className="page">
      {/* Date navigation */}
      <div className="page-header">
        <div className="date-nav">
          <button className="btn btn--ghost btn--icon" onClick={() => setDate(prevDay(date))} title="Previous day">‹</button>
          <input
            type="date"
            className="date-input"
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
          />
          <button
            className="btn btn--ghost btn--icon"
            onClick={() => setDate(nextDay(date))}
            disabled={isToday}
            title="Next day"
          >›</button>
          {!isToday && (
            <button className="btn btn--ghost" onClick={() => setDate(today())}>Today</button>
          )}
        </div>
        <h1 className="page-title">{fmtDate(date)}</h1>
      </div>

      {/* Summary */}
      <div className="day-summary">
        <span className="day-total">
          Total: <strong>{total > 0 ? formatDuration(total) : "—"}</strong>
        </span>
        <span className="day-count">{entries.length} {entries.length === 1 ? "entry" : "entries"}</span>
        <button className="btn btn--primary btn--sm" onClick={() => { setShowForm(true); setEditingEntry(null); }}>
          + Add entry
        </button>
      </div>

      {/* Inline add form */}
      {showForm && !editingEntry && (
        <div className="form-card">
          <EntryForm
            projects={projects}
            date={date}
            onSave={onSaved}
            onCancel={() => setShowForm(false)}
          />
        </div>
      )}

      {/* Entries list */}
      {error && <div className="alert alert--error">{error}</div>}
      {loading ? (
        <div className="spinner-wrap"><span className="spinner" /></div>
      ) : entries.length === 0 ? (
        <div className="empty-state">
          <p>No entries for this day.</p>
          <button className="btn btn--primary" onClick={() => setShowForm(true)}>Add your first entry</button>
        </div>
      ) : (
        <ul className="entry-list">
          {entries.map((entry) => (
            <li key={entry.id} className="entry-card">
              {editingEntry?.id === entry.id ? (
                <EntryForm
                  projects={projects}
                  date={date}
                  entry={entry}
                  onSave={onSaved}
                  onCancel={() => setEditingEntry(null)}
                />
              ) : (
                <div className="entry-row">
                  <span className="proj-badge" style={{ borderLeftColor: entry.project_color }}>
                    {entry.project_name}
                  </span>
                  <span className="entry-duration">{formatDuration(entry.duration_minutes)}</span>
                  <span className="entry-note">{entry.note}</span>
                  <div className="entry-actions">
                    <button className="btn-icon" title="Edit" onClick={() => { setEditingEntry(entry); setShowForm(false); }}>✏️</button>
                    <button className="btn-icon" title="Delete" onClick={() => deleteEntry(entry.id)}>🗑</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
