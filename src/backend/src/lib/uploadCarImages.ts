import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

sharp.cache(false);

const execFileAsync = promisify(execFile);

const UPLOAD_DEADLINE_MS = 180_000;
const CLEANUP_DEADLINE_MS = 10_000;
const CONVERTER_TIMEOUT_MS = 30_000;

const IMAGE_WIDTHS = [1920, 240, 800, 1280] as const;

const HEIF_BRANDS = new Set([
  "heic",
  "heix",
  "hevc",
  "hevx",
  "heim",
  "heis",
  "hevm",
  "hevs",
  "mif1",
  "msf1",
]);

const HEIF_EXTENSIONS = new Set([".heic", ".heif", ".hif"]);

export class UnsupportedImageError extends Error {
  constructor(filename: string, cause?: unknown) {
    super(`Formato de imagem não suportado ou ficheiro inválido (${filename}).`);
    this.name = "UnsupportedImageError";
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

const carImageObjectKeys = (key: string): string[] => {
  if (!key.startsWith("cars/") || !key.endsWith(".webp")) return [key];
  const stem = key.slice(0, -".webp".length);
  return [key, `${stem}-thumb.webp`, `${stem}-card.webp`, `${stem}-gallery.webp`];
};

const readHeader = async (filePath: string): Promise<Buffer> => {
  const handle = await fsp.open(filePath, "r");
  try {
    const header = Buffer.alloc(32);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return header.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
};

const isHeifHeader = (header: Buffer): boolean => {
  if (header.length < 12) return false;
  if (header.subarray(4, 8).toString("ascii") !== "ftyp") return false;
  const brand = header.subarray(8, 12).toString("ascii").toLowerCase();
  if (HEIF_BRANDS.has(brand)) return true;
  for (let offset = 16; offset + 4 <= header.length; offset += 4) {
    if (HEIF_BRANDS.has(header.subarray(offset, offset + 4).toString("ascii").toLowerCase())) {
      return true;
    }
  }
  return false;
};

const isTiffHeader = (header: Buffer): boolean => {
  if (header.length < 4) return false;
  return (
    (header[0] === 0x49 && header[1] === 0x49 && header[2] === 0x2a && header[3] === 0x00) ||
    (header[0] === 0x4d && header[1] === 0x4d && header[2] === 0x00 && header[3] === 0x2a)
  );
};

const convertHeifToPng = async (
  inputPath: string,
  tempDir: string,
  signal: AbortSignal
): Promise<string> => {
  const outPath = path.join(tempDir, "decoded.png");
  await execFileAsync("heif-convert", [inputPath, outPath], {
    timeout: CONVERTER_TIMEOUT_MS,
    signal,
    maxBuffer: 1024 * 1024,
  });
  try {
    await fsp.access(outPath);
    return outPath;
  } catch {
    const entries = (await fsp.readdir(tempDir))
      .filter((name) => /^decoded-\d+\.png$/.test(name))
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    if (entries.length === 0) {
      throw new Error("heif-convert did not produce an output image");
    }
    return path.join(tempDir, entries[0]!);
  }
};

const convertRawToTiff = async (
  inputPath: string,
  tempDir: string,
  signal: AbortSignal
): Promise<string> => {
  const rawPath = path.join(tempDir, "input.raw");
  await fsp.copyFile(inputPath, rawPath);
  await execFileAsync("dcraw_emu", ["-w", "-q", "3", "-T", "-Z", ".tiff", rawPath], {
    timeout: CONVERTER_TIMEOUT_MS,
    signal,
    maxBuffer: 1024 * 1024,
  });
  const outPath = `${rawPath}.tiff`;
  await fsp.access(outPath);
  return outPath;
};

const prepareImagePath = async (
  file: Express.Multer.File,
  tempDir: string,
  signal: AbortSignal
): Promise<string> => {
  const originalName = file.originalname || "imagem";
  const ext = path.extname(originalName).toLowerCase();
  let inputPath = file.path;

  if (!inputPath) {
    if (!file.buffer) {
      throw new UnsupportedImageError(originalName);
    }
    inputPath = path.join(tempDir, `input${/^[.][a-z0-9]{1,10}$/.test(ext) ? ext : ""}`);
    await fsp.writeFile(inputPath, file.buffer);
  }

  const header = await readHeader(inputPath);
  const heifLike = isHeifHeader(header) || HEIF_EXTENSIONS.has(ext);

  if (heifLike) {
    try {
      return await convertHeifToPng(inputPath, tempDir, signal);
    } catch (err) {
      if (signal.aborted) throw err;
      throw new UnsupportedImageError(originalName, err);
    }
  }

  try {
    await sharp(inputPath, { failOn: "error" }).metadata();
    return inputPath;
  } catch (sharpErr) {
    if (ext === ".dng" || isTiffHeader(header)) {
      try {
        return await convertRawToTiff(inputPath, tempDir, signal);
      } catch (rawErr) {
        if (signal.aborted) throw rawErr;
        throw new UnsupportedImageError(originalName, rawErr);
      }
    }
    throw new UnsupportedImageError(originalName, sharpErr);
  }
};

const cleanupObjectKeys = async (
  keys: readonly string[],
  client: S3Client,
  bucket: string,
  deadlineMs: number
): Promise<void> => {
  if (keys.length === 0) return;

  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve();
    }, deadlineMs);
  });
  let nextIndex = 0;
  const worker = async (): Promise<void> => {
    while (nextIndex < keys.length && !controller.signal.aborted) {
      const key = keys[nextIndex++]!;
      try {
        await client.send(
          new DeleteObjectCommand({ Bucket: bucket, Key: key }),
          { abortSignal: controller.signal }
        );
      } catch {}
    }
  };

  try {
    await Promise.race([
      Promise.all(Array.from({ length: Math.min(16, keys.length) }, () => worker())),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
};

export const cleanupCarImages = async (
  keys: readonly string[],
  client: S3Client,
  bucket: string,
  deadlineMs = CLEANUP_DEADLINE_MS
): Promise<void> => {
  await cleanupObjectKeys(keys.flatMap(carImageObjectKeys), client, bucket, deadlineMs);
};

export const uploadCarImages = async (
  files: readonly Express.Multer.File[],
  client: S3Client,
  bucket: string,
  options: { uploadDeadlineMs?: number; cleanupDeadlineMs?: number } = {}
): Promise<string[]> => {
  if (files.length === 0) return [];

  const controller = new AbortController();
  const deadline = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(new Error("Image upload timed out")), { once: true });
  });
  const timer = setTimeout(() => controller.abort(), options.uploadDeadlineMs ?? UPLOAD_DEADLINE_MS);
  const attemptedKeys: string[] = [];
  const imageKeys = new Array<string>(files.length);
  let firstError: unknown;
  let failed = false;

  try {
    for (let index = 0; index < files.length; index++) {
      if (failed || controller.signal.aborted) break;
      const file = files[index]!;
      const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), "bestcarprice-decode-"));
      try {
        const key = `cars/${crypto.randomUUID()}.webp`;
        const objects = carImageObjectKeys(key);
        attemptedKeys.push(key);
        const preparedPath = await Promise.race([
          prepareImagePath(file, tempDir, controller.signal),
          deadline,
        ]);
        const source = sharp(preparedPath, { failOn: "error" }).rotate().keepIccProfile();

        for (let variant = 0; variant < objects.length; variant++) {
          if (failed || controller.signal.aborted) break;
          const buffer = await Promise.race([
            source.clone()
              .resize({ width: IMAGE_WIDTHS[variant]!, withoutEnlargement: true })
              .webp({ quality: 80 })
              .toBuffer(),
            deadline,
          ]);
          if (failed || controller.signal.aborted) break;

          const objectKey = objects[variant]!;
          const send = client.send(
            new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: buffer, ContentType: "image/webp" }),
            { abortSignal: controller.signal }
          );
          void send.then(() => {
            if (controller.signal.aborted) {
              return cleanupObjectKeys([objectKey], client, bucket, options.cleanupDeadlineMs ?? CLEANUP_DEADLINE_MS);
            }
          }).catch(() => {});
          await Promise.race([send, deadline]);
        }
        imageKeys[index] = key;
      } catch (error) {
        if (!failed) {
          firstError = error;
          failed = true;
          controller.abort();
        }
        break;
      } finally {
        await fsp.rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  } finally {
    clearTimeout(timer);
  }

  if (failed || controller.signal.aborted) {
    await cleanupCarImages(attemptedKeys, client, bucket, options.cleanupDeadlineMs);
    throw failed ? firstError : new Error("Image upload timed out");
  }

  return imageKeys;
};
