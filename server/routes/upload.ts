import { Router } from "express";
import multer from "multer";
import crypto from "crypto";
import { createSession } from "../store";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
});

const ALLOWED_EXTENSIONS = new Set([
  "pdf", "jpg", "jpeg", "png", "heic", "xlsx", "xls", "csv",
]);

// Magic byte signatures for file type verification
const MAGIC_BYTES: Record<string, number[][]> = {
  pdf: [[0x25, 0x50, 0x44, 0x46]], // %PDF
  jpg: [[0xFF, 0xD8, 0xFF]],
  jpeg: [[0xFF, 0xD8, 0xFF]],
  png: [[0x89, 0x50, 0x4E, 0x47]],
  xlsx: [[0x50, 0x4B, 0x03, 0x04]], // ZIP (OOXML)
  xls: [[0xD0, 0xCF, 0x11, 0xE0]], // OLE2
};

function verifyMagicBytes(buffer: Buffer, ext: string): boolean {
  const signatures = MAGIC_BYTES[ext];
  // CSV and HEIC don't have reliable magic bytes — skip check
  if (!signatures) return true;
  return signatures.some((sig) =>
    sig.every((byte, i) => buffer.length > i && buffer[i] === byte)
  );
}

/** Sanitize filename to prevent path traversal */
function sanitizeFilename(name: string): string {
  return name.replace(/[^\w.\-]/g, "_").slice(0, 255);
}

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

    if (files.length > 10) {
      res.status(400).json({ error: "Maximum 10 files per upload" });
      return;
    }

    // Validate file types by extension AND magic bytes
    for (const file of files) {
      const ext = file.originalname.toLowerCase().split(".").pop() || "";

      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: `Unsupported file type: ${sanitizeFilename(file.originalname)}. Accepted: PDF, JPEG, PNG, HEIC, XLSX, CSV`,
        });
        return;
      }

      if (!verifyMagicBytes(file.buffer, ext)) {
        res.status(400).json({
          error: `File content does not match extension for: ${sanitizeFilename(file.originalname)}`,
        });
        return;
      }
    }

    const sessionId = crypto.randomUUID();
    const session = createSession(sessionId);

    const fileMeta = files.map((file) => {
      session.files.push({
        originalName: sanitizeFilename(file.originalname),
        mimeType: file.mimetype,
        buffer: file.buffer,
      });

      return {
        name: sanitizeFilename(file.originalname),
        type: file.mimetype,
        size: file.size,
      };
    });

    res.json({ sessionId, files: fileMeta });
  } catch (err: any) {
    console.error("Upload error:", err.message);
    res.status(500).json({ error: "Upload failed" });
  }
});
