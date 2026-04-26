import { useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import {
  type Task,
  type TaskPriority,
  type TaskStatus,
  type Project,
  type User,
  formatDuration,
  parseDuration,
} from "@/api/types";

// ─── Option configs ────────────────────────────────────────────────────────────

const STATUS_OPTS: { value: TaskStatus; label: string; cls: string }[] = [
  { value: "todo",        label: "To Do",       cls: "s-todo" },
  { value: "in_progress", label: "In Progress", cls: "s-inprog" },
  { value: "review",      label: "Review",      cls: "s-review" },
  { value: "done",        label: "Done",        cls: "s-done" },
  { value: "cancelled",   label: "Cancelled",   cls: "s-cancelled" },
];

const PRIORITY_OPTS: { value: TaskPriority; label: string; cls: string }[] = [
  { value: "low",      label: "Low",      cls: "p-low" },
  { value: "medium",   label: "Medium",   cls: "p-medium" },
  { value: "high",     label: "High",     cls: "p-high" },
  { value: "critical", label: "Critical", cls: "p-critical" },
];

// ─── Types ────────────────────────────────────────────────────────────────────

type EditingCell = { id: string; col: string } | null;

// ─── Main component ───────────────────────────────────────────────────────────

export function TasksPage() {
  const [tasks,    setTasks]    = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users,    setUsers]    = useState<User[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);

  const [editingCell, setEditingCell] = useState<EditingCell>(null);
  const [draft,       setDraft]       = useState("");

  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  // ── Load data ──────────────────────────────────────────────────────────────

  useEffect(() => {
    Promise.all([
      api.get<Task[]>("/tasks"),
      api.get<Project[]>("/projects"),
      api.get<User[]>("/auth/users"),
    ])
      .then(([t, p, u]) => {
        setTasks(t);
        setProjects(p.filter(x => !x.archived));
        setUsers(u);
      })
      .catch(e => setError((e as Error).message))
      .finally(() => setLoading(false));
  }, []);

  // Auto-focus input when editing starts
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      if ("select" in inputRef.current) inputRef.current.select();
    }
  }, [editingCell]);

  // Close dropdown cells when clicking outside
  useEffect(() => {
    const DROP_COLS = new Set(["status", "priority", "project_id", "assignee_id"]);
    function onDown(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".tg-select-wrap")) {
        setEditingCell(prev => (prev && DROP_COLS.has(prev.col) ? null : prev));
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // ── CRUD helpers ───────────────────────────────────────────────────────────

  async function addTask() {
    try {
      const task = await api.post<Task>("/tasks", {});
      setTasks(prev => [...prev, task]);
      setEditingCell({ id: task.id, col: "name" });
      setDraft("New task");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function patchTask(id: string, fields: Record<string, unknown>) {
    try {
      const updated = await api.patch<Task>(`/tasks/${id}`, fields);
      setTasks(prev => prev.map(t => t.id === id ? updated : t));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function deleteTask(id: string) {
    if (!confirm("Delete this task?")) return;
    try {
      await api.delete<void>(`/tasks/${id}`);
      setTasks(prev => prev.filter(t => t.id !== id));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // ── Commit helpers ─────────────────────────────────────────────────────────

  function startTextEdit(id: string, col: string, value: string) {
    setEditingCell({ id, col });
    setDraft(value);
  }

  function commitText(task: Task, col: string, draftVal: string) {
    setEditingCell(null);
    const trimmed = draftVal.trim();

    if (col === "estimated") {
      const mins = parseDuration(trimmed);
      if (mins !== task.estimated_minutes) patchTask(task.id, { estimatedMinutes: mins });
      return;
    }

    const KEY_MAP: Record<string, string> = {
      name: "name", description: "description",
      notes: "notes", phase: "phase", stage: "stage",
    };
    const original = String((task as Record<string, unknown>)[col] ?? "");
    if (trimmed === original) return;
    patchTask(task.id, { [KEY_MAP[col] ?? col]: trimmed });
  }

  function commitDate(task: Task, col: string, val: string) {
    setEditingCell(null);
    const API_KEY: Record<string, string> = {
      deadline: "deadline", start_date: "startDate", end_date: "endDate",
    };
    const original = String((task as Record<string, unknown>)[col] ?? "");
    if (val === original) return;
    patchTask(task.id, { [API_KEY[col] ?? col]: val || null });
  }

  // ── Duration display ───────────────────────────────────────────────────────

  function computeDuration(task: Task): string {
    if (!task.start_date || !task.end_date) return "—";
    const diff = new Date(task.end_date).getTime() - new Date(task.start_date).getTime();
    if (diff < 0) return "—";
    return `${Math.round(diff / 86400000) + 1}d`;
  }

  // ─── Cell renderers ────────────────────────────────────────────────────────

  function TextCell({ task, col, value, multiline = false }: {
    task: Task; col: string; value: string; multiline?: boolean;
  }) {
    const isEditing = editingCell?.id === task.id && editingCell?.col === col;
    if (isEditing) {
      const commonProps = {
        ref: inputRef as React.Ref<HTMLInputElement & HTMLTextAreaElement>,
        className: "tg-cell-input" + (multiline ? " tg-cell-textarea" : ""),
        value: draft,
        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft(e.target.value),
        onBlur:    () => commitText(task, col, draft),
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Escape") setEditingCell(null);
          if (e.key === "Enter" && !e.shiftKey) commitText(task, col, draft);
        },
      };
      return multiline
        ? <textarea {...commonProps as React.TextareaHTMLAttributes<HTMLTextAreaElement>} rows={3} />
        : <input   {...commonProps as React.InputHTMLAttributes<HTMLInputElement>} />;
    }
    return (
      <div className="tg-cell-display" onClick={() => startTextEdit(task.id, col, value)} title={value}>
        {value || <span className="tg-placeholder">—</span>}
      </div>
    );
  }

  function DateCell({ task, col }: { task: Task; col: string }) {
    const value   = (task as Record<string, unknown>)[col] as string | null ?? "";
    const isEditing = editingCell?.id === task.id && editingCell?.col === col;
    if (isEditing) {
      return (
        <input
          ref={inputRef as React.Ref<HTMLInputElement>}
          type="date"
          className="tg-cell-input tg-date-input"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={() => commitDate(task, col, draft)}
          onKeyDown={e => {
            if (e.key === "Enter")  commitDate(task, col, draft);
            if (e.key === "Escape") setEditingCell(null);
          }}
        />
      );
    }
    return (
      <div
        className="tg-cell-display"
        onClick={() => { setEditingCell({ id: task.id, col }); setDraft(value); }}
      >
        {value || <span className="tg-placeholder">—</span>}
      </div>
    );
  }

  function EstCell({ task }: { task: Task }) {
    const isEditing = editingCell?.id === task.id && editingCell?.col === "estimated";
    const display   = task.estimated_minutes ? formatDuration(task.estimated_minutes) : "";
    if (isEditing) {
      return (
        <input
          ref={inputRef as React.Ref<HTMLInputElement>}
          className="tg-cell-input"
          value={draft}
          placeholder="e.g. 2h30m"
          onChange={e => setDraft(e.target.value)}
          onBlur={() => commitText(task, "estimated", draft)}
          onKeyDown={e => {
            if (e.key === "Enter")  commitText(task, "estimated", draft);
            if (e.key === "Escape") setEditingCell(null);
          }}
        />
      );
    }
    return (
      <div
        className="tg-cell-display"
        onClick={() => startTextEdit(task.id, "estimated", display)}
        title="e.g. 2h, 90m, 1h30m"
      >
        {display || <span className="tg-placeholder">—</span>}
      </div>
    );
  }

  function StatusCell({ task }: { task: Task }) {
    const isOpen = editingCell?.id === task.id && editingCell?.col === "status";
    const opt    = STATUS_OPTS.find(o => o.value === task.status) ?? STATUS_OPTS[0]!;
    return (
      <div className="tg-select-wrap">
        <button
          className={`tg-pill ${opt.cls}`}
          onClick={() => setEditingCell(isOpen ? null : { id: task.id, col: "status" })}
        >
          {opt.label}
        </button>
        {isOpen && (
          <div className="tg-dropdown">
            {STATUS_OPTS.map(o => (
              <button
                key={o.value}
                className={`tg-drop-opt ${o.cls} ${task.status === o.value ? "active" : ""}`}
                onMouseDown={() => { patchTask(task.id, { status: o.value }); setEditingCell(null); }}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  function PriorityCell({ task }: { task: Task }) {
    const isOpen = editingCell?.id === task.id && editingCell?.col === "priority";
    const opt    = PRIORITY_OPTS.find(o => o.value === task.priority) ?? PRIORITY_OPTS[1]!;
    return (
      <div className="tg-select-wrap">
        <button
          className={`tg-pill ${opt.cls}`}
          onClick={() => setEditingCell(isOpen ? null : { id: task.id, col: "priority" })}
        >
          {opt.label}
        </button>
        {isOpen && (
          <div className="tg-dropdown">
            {PRIORITY_OPTS.map(o => (
              <button
                key={o.value}
                className={`tg-drop-opt ${o.cls} ${task.priority === o.value ? "active" : ""}`}
                onMouseDown={() => { patchTask(task.id, { priority: o.value }); setEditingCell(null); }}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  function ProjectCell({ task }: { task: Task }) {
    const isOpen = editingCell?.id === task.id && editingCell?.col === "project_id";
    return (
      <div className="tg-select-wrap">
        <div
          className="tg-cell-display"
          onClick={() => setEditingCell(isOpen ? null : { id: task.id, col: "project_id" })}
        >
          {task.project_id
            ? <span className="tg-proj-val"><span className="dot" style={{ background: task.project_color ?? "#94a3b8" }} />{task.project_name}</span>
            : <span className="tg-placeholder">—</span>
          }
        </div>
        {isOpen && (
          <div className="tg-dropdown">
            <button
              className="tg-drop-opt"
              onMouseDown={() => { patchTask(task.id, { projectId: null }); setEditingCell(null); }}
            >
              <span className="tg-placeholder">None</span>
            </button>
            {projects.map(p => (
              <button
                key={p.id}
                className={`tg-drop-opt ${task.project_id === p.id ? "active" : ""}`}
                onMouseDown={() => { patchTask(task.id, { projectId: p.id }); setEditingCell(null); }}
              >
                <span className="dot" style={{ background: p.color }} />
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  function AssigneeCell({ task }: { task: Task }) {
    const isOpen = editingCell?.id === task.id && editingCell?.col === "assignee_id";
    return (
      <div className="tg-select-wrap">
        <div
          className="tg-cell-display"
          onClick={() => setEditingCell(isOpen ? null : { id: task.id, col: "assignee_id" })}
        >
          {task.assignee_id
            ? <span className="tg-user-val"><span className="user-avatar user-avatar--sm">{task.assignee_name?.[0]?.toUpperCase()}</span>{task.assignee_name}</span>
            : <span className="tg-placeholder">—</span>
          }
        </div>
        {isOpen && (
          <div className="tg-dropdown">
            <button
              className="tg-drop-opt"
              onMouseDown={() => { patchTask(task.id, { assigneeId: null }); setEditingCell(null); }}
            >
              <span className="tg-placeholder">Unassigned</span>
            </button>
            {users.map(u => (
              <button
                key={u.id}
                className={`tg-drop-opt ${task.assignee_id === u.id ? "active" : ""}`}
                onMouseDown={() => { patchTask(task.id, { assigneeId: u.id }); setEditingCell(null); }}
              >
                <span className="user-avatar user-avatar--sm">{u.name[0]?.toUpperCase()}</span>
                {u.name}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) return <div className="spinner-wrap"><span className="spinner" /></div>;

  return (
    <div className="tasks-page">
      {/* Toolbar */}
      <div className="tasks-toolbar">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">{tasks.length} task{tasks.length !== 1 ? "s" : ""}</p>
        </div>
        <button className="btn btn--primary" onClick={addTask}>+ Add task</button>
      </div>

      {error && <div className="alert alert--error" style={{ margin: "0 20px 12px" }}>{error}</div>}

      {/* Spreadsheet table */}
      <div className="tasks-wrap">
        <table className="task-grid">
          <thead>
            <tr>
              <th className="tg-col tg-sticky tg-name-col">Nazwa zadania</th>
              <th className="tg-col tg-assignee-col">Osoba odp.</th>
              <th className="tg-col tg-status-col">Status</th>
              <th className="tg-col tg-priority-col">Priorytet</th>
              <th className="tg-col tg-desc-col">Opis zadania</th>
              <th className="tg-col tg-notes-col">Notatki</th>
              <th className="tg-col tg-proj-col">Project</th>
              <th className="tg-col tg-date-col">Deadline</th>
              <th className="tg-col tg-text-col">Faza projektu</th>
              <th className="tg-col tg-text-col">Etap</th>
              <th className="tg-col tg-est-col">Estymacja</th>
              <th className="tg-col tg-date-col">Start</th>
              <th className="tg-col tg-date-col">Koniec</th>
              <th className="tg-col tg-dur-col">Czas trwania</th>
              <th className="tg-col tg-actions-col"></th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 ? (
              <tr>
                <td colSpan={15} className="tg-empty">
                  No tasks yet — click <strong>+ Add task</strong> to create one.
                </td>
              </tr>
            ) : tasks.map(task => (
              <tr key={task.id} className="tg-row">
                <td className="tg-sticky">
                  <TextCell task={task} col="name" value={task.name} />
                </td>
                <td><AssigneeCell task={task} /></td>
                <td><StatusCell   task={task} /></td>
                <td><PriorityCell task={task} /></td>
                <td><TextCell task={task} col="description" value={task.description} multiline /></td>
                <td><TextCell task={task} col="notes"       value={task.notes}       multiline /></td>
                <td><ProjectCell  task={task} /></td>
                <td><DateCell task={task} col="deadline"   /></td>
                <td><TextCell task={task} col="phase" value={task.phase} /></td>
                <td><TextCell task={task} col="stage" value={task.stage} /></td>
                <td><EstCell  task={task} /></td>
                <td><DateCell task={task} col="start_date" /></td>
                <td><DateCell task={task} col="end_date"   /></td>
                <td className="tg-dur-val">{computeDuration(task)}</td>
                <td>
                  <button
                    className="btn-icon tg-del-btn"
                    onClick={() => deleteTask(task.id)}
                    title="Delete task"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
