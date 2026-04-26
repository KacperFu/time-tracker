"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
require("./db"); // run migrations on startup
const auth_1 = __importDefault(require("./routes/auth"));
const projects_1 = __importDefault(require("./routes/projects"));
const entries_1 = __importDefault(require("./routes/entries"));
const reports_1 = __importDefault(require("./routes/reports"));
const tasks_1 = __importDefault(require("./routes/tasks"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = Number(process.env.PORT ?? 3001);
app.use((0, cors_1.default)({ origin: "http://localhost:5173", credentials: true }));
app.use(express_1.default.json());
app.use("/api/auth", auth_1.default);
app.use("/api/projects", projects_1.default);
app.use("/api/entries", entries_1.default);
app.use("/api/reports", reports_1.default);
app.use("/api/tasks", tasks_1.default);
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.listen(PORT, () => {
    console.log(`API server running on http://localhost:${PORT}`);
});
