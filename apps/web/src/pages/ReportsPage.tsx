import { useEffect, useState } from "react";
import type {
  DailyReport, DowReport, MemberSummary,
  ProjectReport, TeamReportRow, User,
} from "@/api/types";
import { DOW_LABELS, formatDuration } from "@/api/types";
import { api } from "@/api/client";
import { useAuthStore } from "@/store/auth";
import { DateRangePicker, type DateRange } from "@/components/DateRangePicker";

type Tab = "overview" | "members" | "dow";

function daysAgo(n: number) {
  const d = new Date(); d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function groupByMember(rows: TeamReportRow[]): MemberSummary[] {
  const map = new Map<string, MemberSummary>();
  for (const r of rows) {
    if (!map.has(r.user_id)) {
      map.set(r.user_id, { user_id: r.user_id, user_name: r.user_name, total_minutes: 0, projects: [] });
    }
    const m = map.get(r.user_id)!;
    m.total_minutes += r.total_minutes;
    m.projects.push({
      project_id: r.project_id, project_name: r.project_name,
      project_color: r.project_color, total_minutes: r.total_minutes,
      entry_count: r.entry_count,
    });
  }
  return [...map.values()].sort((a, b) => b.total_minutes - a.total_minutes);
}

export function ReportsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "admin";

  const [range, setRange] = useState<DateRange>({ from: daysAgo(29), to: daysAgo(0) });
  const [filterUserId, setFilterUserId] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const [users, setUsers] = useState<User[]>([]);

  const [daily,     setDaily]     = useState<DailyReport[]>([]);
  const [byProject, setByProject] = useState<ProjectReport[]>([]);
  const [team,      setTeam]      = useState<MemberSummary[]>([]);
  const [dow,       setDow]       = useState<DowReport[]>([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  useEffect(() => {
    if (isAdmin) api.get<User[]>("/auth/users").then(setUsers).catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    setLoading(true);
    setError("");
    const params = { from: range.from, to: range.to, userId: filterUserId || undefined };

    const fetches: Promise<unknown>[] = [
      api.get<DailyReport[]>("/reports/daily", params).then(setDaily),
      api.get<ProjectReport[]>("/reports/projects", params).then(setByProject),
      api.get<DowReport[]>("/reports/dow", params).then(setDow),
    ];
    if (isAdmin) {
      fetches.push(
        api.get<TeamReportRow[]>("/reports/team", { from: range.from, to: range.to })
          .then(rows => setTeam(groupByMember(rows)))
      );
    }
    Promise.all(fetches)
      .catch(e => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [range, filterUserId, isAdmin]);

  const totalMinutes = byProject.reduce((s, r) => s + r.total_minutes, 0);
  const maxDow = Math.max(...dow.map(d => d.total_minutes), 1);

  async function exportCsv() {
    const params = { from: range.from, to: range.to, userId: filterUserId || undefined };
    await api.download("/reports/export", `time-report-${range.from}-${range.to}.csv`, params);
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "dow",      label: "Day of Week" },
    ...(isAdmin ? [{ id: "members" as Tab, label: "Team Members" }] : []),
  ];

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Reports</h1>
        <button className="btn btn--ghost btn--sm" onClick={exportCsv}>⬇ Export CSV</button>
      </div>

      {/* Filter bar */}
      <div className="filter-bar">
        <DateRangePicker value={range} onChange={setRange} />

        {isAdmin && users.length > 0 && (
          <div className="form-field">
            <label>Member</label>
            <select className="input input--sm" value={filterUserId}
              onChange={e => setFilterUserId(e.target.value)}>
              <option value="">All members</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Summary strip */}
      <div className="report-summary-strip">
        <div className="summary-stat">
          <span className="summary-value">{formatDuration(totalMinutes)}</span>
          <span className="summary-label">Total time</span>
        </div>
        <div className="summary-stat">
          <span className="summary-value">{byProject.length}</span>
          <span className="summary-label">Projects</span>
        </div>
        <div className="summary-stat">
          <span className="summary-value">{daily.length}</span>
          <span className="summary-label">Days worked</span>
        </div>
        <div className="summary-stat">
          <span className="summary-value">
            {daily.length > 0 ? formatDuration(Math.round(totalMinutes / daily.length)) : "—"}
          </span>
          <span className="summary-label">Avg per day</span>
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {/* Tabs */}
      <div className="report-tabs">
        {tabs.map(t => (
          <button key={t.id}
            className={`report-tab ${tab === t.id ? "active" : ""}`}
            onClick={() => setTab(t.id)}
          >{t.label}</button>
        ))}
      </div>

      {loading ? (
        <div className="spinner-wrap"><span className="spinner" /></div>
      ) : (
        <>
          {/* ── OVERVIEW TAB ── */}
          {tab === "overview" && (
            <div className="reports-grid">
              {/* By project */}
              <section className="report-section">
                <h2 className="section-title">
                  By project
                  <span className="section-total">{formatDuration(totalMinutes)}</span>
                </h2>
                {byProject.length === 0
                  ? <p className="empty-state-sm">No data for this period</p>
                  : byProject.map(r => (
                    <div key={r.project_id} className="report-row">
                      <span className="dot" style={{ background: r.project_color }} />
                      <span className="report-label">{r.project_name}</span>
                      <div className="report-bar-wrap">
                        <div className="report-bar"
                          style={{ width: `${(r.total_minutes / totalMinutes) * 100}%`, background: r.project_color }} />
                      </div>
                      <span className="report-value">{formatDuration(r.total_minutes)}</span>
                      <span className="report-pct">{((r.total_minutes / totalMinutes) * 100).toFixed(0)}%</span>
                    </div>
                  ))
                }
              </section>

              {/* Daily log */}
              <section className="report-section">
                <h2 className="section-title">Daily log</h2>
                {daily.length === 0
                  ? <p className="empty-state-sm">No data for this period</p>
                  : (
                    <table className="data-table">
                      <thead><tr><th>Date</th><th>Entries</th><th>Total</th></tr></thead>
                      <tbody>
                        {daily.map(d => (
                          <tr key={d.date}>
                            <td>{new Date(d.date + "T00:00:00").toLocaleDateString(undefined,
                              { weekday: "short", month: "short", day: "numeric" })}</td>
                            <td>{d.entry_count}</td>
                            <td><strong>{formatDuration(d.total_minutes)}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )
                }
              </section>
            </div>
          )}

          {/* ── DAY OF WEEK TAB ── */}
          {tab === "dow" && (
            <section className="report-section report-section--wide">
              <h2 className="section-title">Hours by day of week</h2>
              {dow.length === 0
                ? <p className="empty-state-sm">No data for this period</p>
                : (
                  <div className="dow-chart">
                    {/* Sort Mon–Sun (reorder from Sun=0 to Mon=0) */}
                    {[1,2,3,4,5,6,0].map(dayIdx => {
                      const entry = dow.find(d => d.dow === dayIdx);
                      const mins = entry?.total_minutes ?? 0;
                      const pct  = (mins / maxDow) * 100;
                      const isWeekend = dayIdx === 0 || dayIdx === 6;
                      return (
                        <div key={dayIdx} className={`dow-col ${isWeekend ? "weekend" : ""}`}>
                          <div className="dow-bar-wrap">
                            <div className="dow-bar" style={{ height: `${pct}%` }} />
                          </div>
                          <span className="dow-value">{mins > 0 ? formatDuration(mins) : "—"}</span>
                          <span className="dow-label">{DOW_LABELS[dayIdx]}</span>
                        </div>
                      );
                    })}
                  </div>
                )
              }
              {dow.length > 0 && (
                <table className="data-table" style={{ marginTop: 20 }}>
                  <thead>
                    <tr><th>Day</th><th>Entries</th><th>Total time</th><th>Avg per week</th></tr>
                  </thead>
                  <tbody>
                    {[1,2,3,4,5,6,0].map(dayIdx => {
                      const entry = dow.find(d => d.dow === dayIdx);
                      const mins = entry?.total_minutes ?? 0;
                      const weeks = Math.max(1, Math.ceil(
                        (new Date(range.to).getTime() - new Date(range.from).getTime()) / (7 * 86400_000)
                      ));
                      return (
                        <tr key={dayIdx}>
                          <td>{DOW_LABELS[dayIdx]}</td>
                          <td>{entry?.entry_count ?? 0}</td>
                          <td><strong>{mins > 0 ? formatDuration(mins) : "—"}</strong></td>
                          <td>{mins > 0 ? formatDuration(Math.round(mins / weeks)) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* ── TEAM MEMBERS TAB (admin only) ── */}
          {tab === "members" && isAdmin && (
            <div className="members-report">
              {team.length === 0
                ? <p className="empty-state-sm">No data for this period</p>
                : team.map(member => {
                  const memberTotal = member.total_minutes;
                  return (
                    <section key={member.user_id} className="report-section member-section">
                      <div className="member-header">
                        <span className="user-avatar user-avatar--sm">
                          {member.user_name[0]?.toUpperCase()}
                        </span>
                        <h2 className="member-name">{member.user_name}</h2>
                        <span className="member-total">{formatDuration(memberTotal)}</span>
                      </div>

                      {member.projects.map(p => (
                        <div key={p.project_id} className="report-row">
                          <span className="dot" style={{ background: p.project_color }} />
                          <span className="report-label">{p.project_name}</span>
                          <div className="report-bar-wrap">
                            <div className="report-bar"
                              style={{ width: `${(p.total_minutes / memberTotal) * 100}%`, background: p.project_color }} />
                          </div>
                          <span className="report-value">{formatDuration(p.total_minutes)}</span>
                          <span className="report-pct">{((p.total_minutes / memberTotal) * 100).toFixed(0)}%</span>
                        </div>
                      ))}
                    </section>
                  );
                })
              }
            </div>
          )}
        </>
      )}
    </div>
  );
}
