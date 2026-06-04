import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { uploadRouter } from "./routes/upload";
import { extractRouter } from "./routes/extract";
import { calculateRouter } from "./routes/calculate";
import { chatRouter } from "./routes/chat";
import { exportRouter } from "./routes/export";

const app = express();
const PORT = 3001;

// Security headers
app.use(helmet());

// CORS — restrict to known origins
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(",") || [
  "http://localhost:5180",
];
app.use(
  cors({
    origin: ALLOWED_ORIGINS,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    maxAge: 3600,
  })
);

// Global rate limit
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later" },
  })
);

app.use(express.json({ limit: "10mb" }));

// Stricter rate limits for expensive endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30,
  message: { error: "AI request limit reached, try again later" },
});

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: { error: "Upload limit reached, try again later" },
});

app.use("/api/upload", uploadLimiter);
app.use("/api/extract", aiLimiter);
app.use("/api/chat", aiLimiter);

app.use("/api", uploadRouter);
app.use("/api", extractRouter);
app.use("/api", calculateRouter);
app.use("/api", chatRouter);
app.use("/api", exportRouter);

app.listen(PORT, () => {
  console.log(`HMRC Tax Analyser server running on http://localhost:${PORT}`);
});
