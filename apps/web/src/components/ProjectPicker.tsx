import { useState, useRef, useEffect } from "react";
import type { Project } from "@/api/types";

interface Props {
  projects: Project[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}

export function ProjectPicker({ projects, value, onChange, placeholder = "Select project…" }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const selected = projects.find((p) => p.id === value);
  const filtered = projects.filter(
    (p) => p.archived === 0 && p.name.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <div className="picker" ref={ref}>
      <button
        type="button"
        className="picker-trigger"
        onClick={() => { setOpen((o) => !o); setSearch(""); }}
      >
        {selected ? (
          <span className="picker-selected">
            <span className="dot" style={{ background: selected.color }} />
            {selected.name}
          </span>
        ) : (
          <span className="picker-placeholder">{placeholder}</span>
        )}
        <span className="picker-chevron">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="picker-dropdown">
          <input
            className="picker-search"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          <ul className="picker-list">
            {filtered.length === 0 && <li className="picker-empty">No projects found</li>}
            {filtered.map((p) => (
              <li
                key={p.id}
                className={`picker-option ${p.id === value ? "selected" : ""}`}
                onClick={() => { onChange(p.id); setOpen(false); }}
              >
                <span className="dot" style={{ background: p.color }} />
                {p.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
