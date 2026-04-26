import { useState } from "react";
import type { Project, TimeEntry } from "@/api/types";
import { parseDuration, formatDuration } from "@/api/types";
import { ProjectPicker } from "./ProjectPicker";
import { api } from "@/api/client";

interface Props {
  projects: Project[];
  date: string;
  entry?: TimeEntry;
  onSave: (entry: TimeEntry) => void;
  onCancel: () => void;
}

export function EntryForm({ projects, date, entry, onSave, onCancel }: Props) {
  const [projectId, setProjectId] = useState(entry?.project_id ?? "");
  const [duration, setDuration] = useState(entry ? formatDuration(entry.duration_minutes) : "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const durationMinutes = parseDuration(duration);
  const durationValid = durationMinutes !== null && durationMinutes > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!projectId) { setError("Please select a project"); return; }
    if (!durationValid) { setError("Invalid duration — try '2h', '90m', '1.5h', '2h30m'"); return; }

    setSaving(true);
    setError("");
    try {
      let saved: TimeEntry;
      if (entry) {
        saved = await api.patch<TimeEntry>(`/entries/${entry.id}`, {
          projectId,
          durationMinutes,
          note,
        });
      } else {
        saved = await api.post<TimeEntry>("/entries", {
          projectId,
          date,
          durationMinutes,
          note,
        });
      }
      onSave(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="entry-form" onSubmit={submit}>
      <div className="form-row">
        <div className="form-field">
          <label>Project</label>
          <ProjectPicker projects={projects} value={projectId} onChange={setProjectId} />
        </div>
        <div className="form-field form-field--sm">
          <label>Duration</label>
          <input
            className={`input ${duration && !durationValid ? "input--error" : ""}`}
            placeholder="e.g. 2h, 90m, 1.5h"
            value={duration}
            onChange={(e) => { setDuration(e.target.value); setError(""); }}
          />
          {duration && durationValid && (
            <span className="field-hint">{durationMinutes} min</span>
          )}
        </div>
        <div className="form-field form-field--grow">
          <label>Note</label>
          <input
            className="input"
            placeholder="What did you work on?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={saving}>
          {saving ? "Saving…" : entry ? "Save changes" : "Add entry"}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
