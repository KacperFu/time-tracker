import { useEffect, useState } from "react";
import type { Project } from "@/api/types";
import { api } from "@/api/client";

const COLORS = [
  "#3b82f6","#10b981","#f59e0b","#ec4899","#6366f1",
  "#14b8a6","#f97316","#8b5cf6","#ef4444","#64748b",
];

interface FormState { name: string; color: string }

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState<FormState>({ name: "", color: COLORS[0]! });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api.get<Project[]>("/projects", { includeArchived: showArchived ? "true" : undefined })
      .then(setProjects)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [showArchived]); // eslint-disable-line react-hooks/exhaustive-deps

  function startEdit(p: Project) {
    setEditingId(p.id);
    setForm({ name: p.name, color: p.color });
    setShowNew(false);
  }

  async function saveEdit() {
    if (!form.name.trim()) return;
    await api.patch(`/projects/${editingId}`, { name: form.name, color: form.color });
    setEditingId(null);
    load();
  }

  async function createProject() {
    if (!form.name.trim()) { setError("Name is required"); return; }
    setError("");
    await api.post("/projects", { name: form.name, color: form.color });
    setShowNew(false);
    setForm({ name: "", color: COLORS[0]! });
    load();
  }

  async function toggleArchive(p: Project) {
    await api.patch(`/projects/${p.id}`, { archived: !p.archived });
    load();
  }

  async function deleteProject(p: Project) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/projects/${p.id}`);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Projects</h1>
        <div className="header-actions">
          <label className="toggle-label">
            <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
            Show archived
          </label>
          <button className="btn btn--primary btn--sm" onClick={() => { setShowNew(true); setEditingId(null); setForm({ name: "", color: COLORS[0]! }); }}>
            + New project
          </button>
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {showNew && (
        <div className="form-card">
          <h3 className="form-card-title">New project</h3>
          <ProjectForm form={form} onChange={setForm} />
          <div className="form-actions">
            <button className="btn btn--primary" onClick={createProject}>Create</button>
            <button className="btn btn--ghost" onClick={() => setShowNew(false)}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="spinner-wrap"><span className="spinner" /></div>
      ) : (
        <div className="project-grid">
          {projects.map((p) => (
            <div key={p.id} className={`project-card ${p.archived ? "project-card--archived" : ""}`}>
              {editingId === p.id ? (
                <>
                  <ProjectForm form={form} onChange={setForm} />
                  <div className="form-actions">
                    <button className="btn btn--primary btn--sm" onClick={saveEdit}>Save</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </>
              ) : (
                <>
                  <div className="project-card-header">
                    <span className="color-swatch" style={{ background: p.color }} />
                    <span className="project-name">{p.name}</span>
                    {p.archived === 1 && <span className="badge badge--gray">Archived</span>}
                  </div>
                  <div className="project-card-actions">
                    <button className="btn-icon" title="Edit" onClick={() => startEdit(p)}>✏️</button>
                    <button className="btn-icon" title={p.archived ? "Restore" : "Archive"} onClick={() => toggleArchive(p)}>
                      {p.archived ? "♻️" : "📦"}
                    </button>
                    <button className="btn-icon" title="Delete" onClick={() => deleteProject(p)}>🗑</button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectForm({ form, onChange }: { form: FormState; onChange: (f: FormState) => void }) {
  return (
    <div className="form-row">
      <div className="form-field form-field--grow">
        <label>Name</label>
        <input className="input" placeholder="Project name" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} autoFocus />
      </div>
      <div className="form-field">
        <label>Color</label>
        <div className="color-row">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`color-btn ${form.color === c ? "selected" : ""}`}
              style={{ background: c }}
              onClick={() => onChange({ ...form, color: c })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
