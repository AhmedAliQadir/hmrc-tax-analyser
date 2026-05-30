import { Router } from "express";
import multer from "multer";
import crypto from "crypto";
import { createSession } from "../store";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const ALLOWED_MIMES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
];

export const uploadRouter = Router();

const uploadMiddleware = upload.any();

uploadRouter.post("/upload", (req, res, next) => {
  uploadMiddleware(req, res, (err: any) => {
    if (err) {
      res.status(400).json({ error: err.message || "Upload failed" });
      return;
    }
    next();
  });
}, async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[] | undefined;

    if (!files || files.length === 0) {
      res.status(400).json({ error: "No files uploaded" });
      return;
    }

    // Validate file types
    for (const file of files) {
      const ext = file.originalname.toLowerCase().split(".").pop();
      const isAllowed =
        ALLOWED_MIMES.includes(file.mimetype) ||
        ["pdf", "jpg", "jpeg", "png", "heic", "xlsx", "xls", "csv"].includes(ext || "");

      if (!isAllowed) {
        res.status(400).json({
          error: `Unsupported file type: ${file.originalname}. Accepted: PDF, JPEG, PNG, HEIC, XLSX, CSV`,
        });
        return;
      }
    }

    const sessionId = crypto.randomUUID();
    const session = createSession(sessionId);

    const fileMeta = files.map((file) => {
      session.files.push({
        originalName: file.originalname,
        mimeType: file.mimetype,
        buffer: file.buffer,
      });

      return {
        name: file.originalname,
        type: file.mimetype,
        size: file.size,
      };
    });

    res.json({ sessionId, files: fileMeta });
  } catch (err: any) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Upload failed: " + err.message });
  }
});
