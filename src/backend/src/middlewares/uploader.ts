import { NextFunction, Request, Response } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import multer, { FileFilterCallback } from "multer";

export const MAX_IMAGE_FILES = 50;
export const MAX_IMAGE_FILE_SIZE_BYTES = 30 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([
  ".heic",
  ".heif",
  ".hif",
  ".jpg",
  ".jpeg",
  ".jpe",
  ".png",
  ".webp",
  ".avif",
  ".gif",
  ".tif",
  ".tiff",
  ".bmp",
  ".dng",
]);

class InvalidUploadTypeError extends Error {
  constructor(filename: string) {
    super(`Formato de imagem não suportado (${filename}).`);
    this.name = "InvalidUploadTypeError";
  }
}

interface UploadRequest extends Request {
  uploadTempDir?: string;
}

const FALLBACK_MIME_TYPES = new Set([
  "",
  "application/octet-stream",
  "text/plain",
  "application/heic",
  "application/heif",
]);

const isSupportedUploadFile = (file: Express.Multer.File): boolean => {
  const mime = (file.mimetype || "").toLowerCase();
  if (mime.startsWith("image/")) {
    return true;
  }
  const ext = path.extname(file.originalname || "").toLowerCase();
  return FALLBACK_MIME_TYPES.has(mime) && ALLOWED_EXTENSIONS.has(ext);
};

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const uploadReq = req as UploadRequest;
    if (uploadReq.uploadTempDir) {
      cb(null, uploadReq.uploadTempDir);
      return;
    }
    fsp.mkdtemp(path.join(os.tmpdir(), "bestcarprice-upload-"))
      .then((dir) => {
        uploadReq.uploadTempDir = dir;
        cb(null, dir);
      })
      .catch((err) => cb(err as Error, ""));
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || "").toLowerCase();
    const safeExt = /^[.][a-z0-9]{1,10}$/.test(rawExt) ? rawExt : "";
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const filter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
) => {
  if (isSupportedUploadFile(file)) {
    cb(null, true);
  } else {
    cb(new InvalidUploadTypeError(file.originalname || "ficheiro"));
  }
};

const uploader = multer({
  storage,
  fileFilter: filter,
  limits: {
    files: MAX_IMAGE_FILES,
    fileSize: MAX_IMAGE_FILE_SIZE_BYTES,
    parts: 100,
  },
});

const removeDirSafe = (dir: string | undefined): void => {
  if (!dir) return;
  fs.rm(dir, { recursive: true, force: true }, () => {});
};

export const uploadCarFiles = (req: Request, res: Response, next: NextFunction): void => {
  const uploadReq = req as UploadRequest;
  let cleaned = false;
  const cleanup = (): void => {
    if (cleaned) return;
    cleaned = true;
    removeDirSafe(uploadReq.uploadTempDir);
    uploadReq.uploadTempDir = undefined;
  };
  res.once("finish", cleanup);
  res.once("close", cleanup);

  uploader.array("images", MAX_IMAGE_FILES)(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    cleanup();
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({ error: "Uma das fotografias excede o limite de 30 MB." });
        return;
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        res.status(400).json({ error: `Pode enviar no máximo ${MAX_IMAGE_FILES} fotografias de cada vez.` });
        return;
      }
      res.status(400).json({ error: `Erro no envio de ficheiros: ${err.message}` });
      return;
    }
    if (err instanceof InvalidUploadTypeError) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error("Unexpected upload error:", {
      message: err instanceof Error ? err.message : String(err),
      contentType: req.headers["content-type"],
      contentLength: req.headers["content-length"],
      transferEncoding: req.headers["transfer-encoding"],
      complete: req.complete,
      destroyed: req.destroyed,
      bytesRead: req.socket?.bytesRead,
    }, err);
    res.status(400).json({ error: "Não foi possível processar os ficheiros enviados." });
  });
};

export default uploader;
