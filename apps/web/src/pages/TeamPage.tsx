import { useEffect, useState } from "react";
import type { User } from "@/api/types";
import { api } from "@/api/client";
import { useAuthStore } from "@/store/auth";
import { useNavigate } from "react-router-dom";

export function TeamPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role !== "admin") { navigate("/log"); return; }
    api.get<User[]>("/auth/users")
      .then(setUsers)
      .finally(() => setLoading(false));
  }, [user, navigate]);

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">Team</h1>
        <p className="page-subtitle">New members can self-register at the login screen.</p>
      </div>

      {loading ? (
        <div className="spinner-wrap"><span className="spinner" /></div>
      ) : (
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <span className="user-avatar user-avatar--sm">{u.name[0]?.toUpperCase()}</span>
                  {u.name}
                </td>
                <td>{u.email}</td>
                <td><span className={`badge ${u.role === "admin" ? "badge--blue" : "badge--gray"}`}>{u.role}</span></td>
                <td>{new Date((u as unknown as Record<string, string>)["created_at"]).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
