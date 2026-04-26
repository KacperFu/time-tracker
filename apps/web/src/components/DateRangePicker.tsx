import { useState, useRef, useEffect } from "react";

export interface DateRange { from: string; to: string }

interface Props {
  value: DateRange;
  onChange: (r: DateRange) => void;
}

// ── Date helpers ──────────────────────────────────────────────────────────────
function toISO(d: Date) { return d.toISOString().slice(0, 10); }
function today() { return toISO(new Date()); }

function addDays(d: Date, n: number) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
function startOfWeek(d: Date) {
  const r = new Date(d);
  const day = r.getDay();
  r.setDate(r.getDate() - (day === 0 ? 6 : day - 1)); // Monday
  return r;
}
function endOfWeek(d: Date) { return addDays(startOfWeek(d), 6); }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date)   { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }

function fmtLabel(from: string, to: string) {
  if (from === to) return new Date(from + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const f = new Date(from + "T00:00:00");
  const t = new Date(to   + "T00:00:00");
  const sameMonth = f.getMonth() === t.getMonth() && f.getFullYear() === t.getFullYear();
  if (sameMonth) {
    return `${f.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${t.getDate()}`;
  }
  return `${f.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${t.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

const PRESETS = [
  { label: "Today",       get: () => { const d = today(); return { from: d, to: d }; } },
  { label: "This week",   get: () => { const n = new Date(); return { from: toISO(startOfWeek(n)), to: toISO(endOfWeek(n)) }; } },
  { label: "Last week",   get: () => { const n = addDays(new Date(), -7); return { from: toISO(startOfWeek(n)), to: toISO(endOfWeek(n)) }; } },
  { label: "This month",  get: () => { const n = new Date(); return { from: toISO(startOfMonth(n)), to: toISO(endOfMonth(n)) }; } },
  { label: "Last month",  get: () => { const n = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1); return { from: toISO(startOfMonth(n)), to: toISO(endOfMonth(n)) }; } },
  { label: "Last 30 d",   get: () => ({ from: toISO(addDays(new Date(), -29)), to: today() }) },
  { label: "Last 90 d",   get: () => ({ from: toISO(addDays(new Date(), -89)), to: today() }) },
];

const DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function buildCalendar(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const start = startOfWeek(first);
  const weeks: Date[][] = [];
  let cursor = new Date(start);
  while (cursor.getMonth() === month || weeks.length === 0) {
    const week: Date[] = [];
    for (let i = 0; i < 7; i++) { week.push(new Date(cursor)); cursor = addDays(cursor, 1); }
    weeks.push(week);
    if (cursor.getMonth() !== month && weeks.length >= 4) break;
  }
  return weeks;
}

export function DateRangePicker({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear]   = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  }

  function selectWeek(week: Date[]) {
    onChange({ from: toISO(week[0]!), to: toISO(week[6]!) });
    setOpen(false);
  }

  function selectMonth() {
    const d = new Date(viewYear, viewMonth, 1);
    onChange({ from: toISO(startOfMonth(d)), to: toISO(endOfMonth(d)) });
    setOpen(false);
  }

  const weeks = buildCalendar(viewYear, viewMonth);
  const fromD = new Date(value.from + "T00:00:00");
  const toD   = new Date(value.to   + "T00:00:00");

  function inRange(d: Date) {
    return d >= fromD && d <= toD;
  }

  const monthName = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="drp" ref={ref}>
      <button type="button" className="drp-trigger" onClick={() => setOpen(o => !o)}>
        📅 {fmtLabel(value.from, value.to)}
        <span className="picker-chevron">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="drp-panel">
          {/* Presets */}
          <div className="drp-presets">
            {PRESETS.map(p => (
              <button key={p.label} type="button" className="drp-preset" onClick={() => { onChange(p.get()); setOpen(false); }}>
                {p.label}
              </button>
            ))}
          </div>

          {/* Calendar */}
          <div className="drp-cal">
            <div className="drp-cal-header">
              <button type="button" className="drp-nav" onClick={prevMonth}>‹</button>
              <button type="button" className="drp-month-btn" onClick={selectMonth} title="Select entire month">
                {monthName}
              </button>
              <button type="button" className="drp-nav" onClick={nextMonth}>›</button>
            </div>
            <table className="drp-grid">
              <thead>
                <tr>
                  <th className="drp-wk-th">Wk</th>
                  {DOW.map(d => <th key={d}>{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {weeks.map((week, wi) => {
                  const weekNum = getWeekNumber(week[0]!);
                  const isSelected = week.some(d => inRange(d));
                  return (
                    <tr
                      key={wi}
                      className={`drp-week-row ${isSelected ? "selected" : ""}`}
                      onClick={() => selectWeek(week)}
                      title="Click to select this week"
                    >
                      <td className="drp-wk-num">{weekNum}</td>
                      {week.map((day, di) => {
                        const iso = toISO(day);
                        const inM = day.getMonth() === viewMonth;
                        const isSel = inRange(day);
                        const isFrom = iso === value.from;
                        const isTo   = iso === value.to;
                        return (
                          <td
                            key={di}
                            className={[
                              "drp-day",
                              !inM   ? "other-month" : "",
                              isSel  ? "in-range"    : "",
                              isFrom ? "range-start" : "",
                              isTo   ? "range-end"   : "",
                            ].join(" ")}
                          >
                            {day.getDate()}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Manual inputs */}
          <div className="drp-manual">
            <input type="date" className="input input--sm" value={value.from}
              onChange={e => onChange({ ...value, from: e.target.value })} />
            <span>–</span>
            <input type="date" className="input input--sm" value={value.to}
              onChange={e => onChange({ ...value, to: e.target.value })} />
          </div>
        </div>
      )}
    </div>
  );
}

function getWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}
