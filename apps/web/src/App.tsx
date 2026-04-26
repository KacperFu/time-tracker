import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "@/store/auth";
import { Layout } from "@/components/Layout";
import { LoginPage } from "@/pages/LoginPage";
import { LogPage } from "@/pages/LogPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { TeamPage } from "@/pages/TeamPage";
import { TasksPage } from "@/pages/TasksPage";
import "./App.css";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthStore();
  if (loading) return <div className="full-center"><span className="spinner" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  const { restore } = useAuthStore();
  useEffect(() => { restore(); }, [restore]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/log" replace />} />
          <Route path="log"      element={<LogPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="reports"  element={<ReportsPage />} />
          <Route path="team"     element={<TeamPage />} />
          <Route path="tasks"    element={<TasksPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/log" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
