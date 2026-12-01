import "./config/env.js";
import express from "express";
import cors from "cors";
import records from "./routes/record.js";
import {
  closeDatabase,
  connectToDatabase,
  pingDatabase,
} from "./db/connection.js";

const PORT = Number(process.env.PORT) || 5050;
const app = express();

function parseAllowedOrigins(raw) {
  if (!raw || !raw.trim()) {
    return [];
  }
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN);

const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (health checks, curl, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    // If CORS_ORIGIN is not configured or explicitly "*", allow all origins
    if (allowedOrigins.length === 0 || allowedOrigins.includes("*")) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.replace(/\/+$/, "");
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    const err = new Error(`Origin ${origin} is not allowed by CORS policy.`);
    err.status = 403;
    return callback(err);
  },
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "employee-management-api",
  });
});

app.get("/health", async (_req, res) => {
  try {
    await pingDatabase();
    res.status(200).json({ status: "ok", database: "connected" });
  } catch (err) {
    console.error("Health check failed:", err.message);
    res.status(503).json({ status: "error", database: "disconnected" });
  }
});

app.use("/record", records);

// 404 handler for unknown routes
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found." });
});

// Centralized error handler (including malformed JSON and CORS errors)
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({ error: "Invalid JSON request body." });
  }

  const status = Number.isInteger(err?.status) ? err.status : 500;
  if (status >= 500) {
    console.error("Unhandled server error:", err);
  }

  res.status(status).json({
    error: status >= 500 ? "Internal server error." : err.message,
  });
});

let httpServer;
let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await closeDatabase();
    console.log("Shutdown complete.");
    process.exit(0);
  } catch (err) {
    console.error("Error during shutdown:", err);
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

async function startServer() {
  try {
    await connectToDatabase();
    if (allowedOrigins.length === 0) {
      console.warn(
        "CORS_ORIGIN is not set; allowing all origins. Set CORS_ORIGIN in production to restrict access."
      );
    } else {
      console.log(`CORS allowed origins: ${allowedOrigins.join(", ")}`);
    }

    httpServer = app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
}

startServer();
