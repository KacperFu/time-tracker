import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import "./db"; // run migrations on startup

import authRoutes from "./routes/auth";
import projectRoutes from "./routes/projects";
import entryRoutes from "./routes/entries";
import reportRoutes from "./routes/reports";
import taskRoutes from "./routes/tasks";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

const ALLOWED_ORIGIN = process.env.FRONTEND_URL ?? "http://localhost:5173";
app.use(cors({ origin: ALLOWED_ORIGIN, credentials: true }));
app.use(express.json());

app.use("/api/auth",     authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/entries",  entryRoutes);
app.use("/api/reports",  reportRoutes);
app.use("/api/tasks",    taskRoutes);

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`);
});
