import { GetObjectCommand, HeadObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import express, { Request, Response } from "express";
import s3Config from "../lib/setup/s3.js";
import { cleanupCarImages, UnsupportedImageError, uploadCarImages } from "../lib/uploadCarImages.js";
import authenticator from "../middlewares/authentication.js";
import { MAX_IMAGE_FILES, uploadCarFiles } from "../middlewares/uploader.js";
import {
  CarFilters,
  createCar,
  deleteCar,
  findAllCars,
  findCarById,
  findFeaturedCars,
  updateCar,
} from "../models/car.js";

const router = express.Router();

const isValidDisplacement = (value: unknown): boolean =>
  (typeof value === "string" || typeof value === "number") &&
  String(value).trim() !== "" &&
  Number.isInteger(Number(value)) &&
  Number(value) >= 0;

const isValidOrigin = (value: unknown): boolean =>
  value === undefined || value === null || value === "" ||
  value === "Nacional" || value === "Importado";

const isValidRegistrationDate = (value: unknown): value is string =>
  typeof value === "string" && /^(0[1-9]|1[0-2])\/(?!0000)[0-9]{4}$/.test(value);

const isValidRegistrationYear = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9]{1,4}$/.test(value) && Number(value) >= 1;

type ImageOrderEntry = { existing: string } | { new: number };

const parseImageOrder = (
  raw: unknown,
  existingImages: readonly string[],
  fileCount: number
): ImageOrderEntry[] | null => {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_IMAGE_FILES) return null;
  const existingSet = new Set(existingImages);
  const seenExisting = new Set<string>();
  const seenNew = new Set<number>();
  const order: ImageOrderEntry[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
    const keys = Object.keys(entry);
    if (keys.length !== 1) return null;
    if (keys[0] === "existing") {
      const value = (entry as { existing: unknown }).existing;
      if (typeof value !== "string" || !existingSet.has(value) || seenExisting.has(value)) return null;
      seenExisting.add(value);
      order.push({ existing: value });
    } else if (keys[0] === "new") {
      const value = (entry as { new: unknown }).new;
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= fileCount || seenNew.has(value)) return null;
      seenNew.add(value);
      order.push({ new: value });
    } else {
      return null;
    }
  }
  if (seenNew.size !== fileCount) return null;
  return order;
};

const parseFeaturesJson = (raw: unknown): string[] | null => {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const result: string[] = [];
  for (const item of parsed) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (trimmed) result.push(trimmed);
  }
  return result;
};

router.get("/cars/featured", async (_req, res) => {
  const cars = await findFeaturedCars();
  res.json(cars);
});

router.get("/cars", async (req, res) => {
  const minRegistrationYear = req.query.min_registration_year;
  const maxRegistrationYear = req.query.max_registration_year;
  if (minRegistrationYear !== undefined && !isValidRegistrationYear(minRegistrationYear)) {
    res.status(400).json({ error: "Invalid min_registration_year (1-9999)" });
    return;
  }
  if (maxRegistrationYear !== undefined && !isValidRegistrationYear(maxRegistrationYear)) {
    res.status(400).json({ error: "Invalid max_registration_year (1-9999)" });
    return;
  }

  const filters: CarFilters = {
    make: req.query.make as string | undefined,
    fuel: req.query.fuel as string | undefined,
    transmission: req.query.transmission as string | undefined,
    body_type: req.query.body_type as string | undefined,
    min_price: req.query.min_price ? Number(req.query.min_price) : undefined,
    max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
    min_registration_year: minRegistrationYear === undefined ? undefined : Number(minRegistrationYear),
    max_registration_year: maxRegistrationYear === undefined ? undefined : Number(maxRegistrationYear),
  };
  const cars = await findAllCars(filters);
  res.json(cars);
});

router.get("/cars/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid car id" });
    return;
  }
  const car = await findCarById(id);
  if (!car) {
    res.status(404).json({ error: "Car not found" });
    return;
  }
  res.json(car);
});

router.post("/cars", authenticator, uploadCarFiles, async (req, res) => {
  const requiredStrings = ['make', 'model', 'fuel', 'transmission', 'body_type', 'color'] as const;
  for (const field of requiredStrings) {
    if (!req.body[field] || typeof req.body[field] !== 'string' || !req.body[field].trim()) {
      res.status(400).json({ error: `Missing required field: ${field}` });
      return;
    }
  }

  const requiredNumbers = ['mileage', 'power', 'seats', 'price'] as const;
  for (const field of requiredNumbers) {
    if (req.body[field] === undefined || req.body[field] === '' || isNaN(Number(req.body[field]))) {
      res.status(400).json({ error: `Invalid or missing numeric field: ${field}` });
      return;
    }
  }
  if (!isValidRegistrationDate(req.body.registration_date)) {
    res.status(400).json({ error: "Invalid or missing registration_date (MM/AAAA)" });
    return;
  }

  if (!isValidDisplacement(req.body.displacement)) {
    res.status(400).json({ error: "Invalid or missing numeric field: displacement" });
    return;
  }

  if (!isValidOrigin(req.body.origin)) {
    res.status(400).json({ error: "Invalid origin" });
    return;
  }

  const files = (req.files as Express.Multer.File[]) || [];
  let imageKeys: string[];
  try {
    imageKeys = await uploadCarImages(files, s3Config.s3, s3Config.bucket);
  } catch (error) {
    console.error("Failed to upload car images:", error);
    if (error instanceof UnsupportedImageError) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: "Falha ao processar ou guardar as imagens." });
    return;
  }
  const features = req.body.features
    ? Array.isArray(req.body.features)
      ? req.body.features
      : [req.body.features]
    : [];

  try {
    const car = await createCar({
      make: req.body.make,
      model: req.body.model,
      version: req.body.version,
      mileage: Number(req.body.mileage),
      fuel: req.body.fuel,
      transmission: req.body.transmission,
      power: Number(req.body.power),
      displacement: Number(req.body.displacement),
      color: req.body.color,
      seats: Number(req.body.seats),
      body_type: req.body.body_type,
      price: Number(req.body.price),
      description: req.body.description,
      features,
      images: imageKeys,
      featured: req.body.featured === "true" || req.body.featured === true,
      registration_date: req.body.registration_date,
      origin: req.body.origin || null,
    });
    res.status(201).json(car);
  } catch (error) {
    await cleanupCarImages(imageKeys, s3Config.s3, s3Config.bucket);
    throw error;
  }
});

router.put("/cars/:id", authenticator, uploadCarFiles, async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid car id" });
    return;
  }

  const existing = await findCarById(id);
  if (!existing) {
    res.status(404).json({ error: "Car not found" });
    return;
  }

  if (req.body.displacement !== undefined && !isValidDisplacement(req.body.displacement)) {
    res.status(400).json({ error: "Invalid numeric field: displacement" });
    return;
  }

  if (!isValidOrigin(req.body.origin)) {
    res.status(400).json({ error: "Invalid origin" });
    return;
  }
  if (req.body.sold !== undefined && req.body.sold !== "true" && req.body.sold !== "false") {
    res.status(400).json({ error: "Invalid sold value" });
    return;
  }

  if (req.body.registration_date !== undefined && !isValidRegistrationDate(req.body.registration_date)) {
    res.status(400).json({ error: "Invalid registration_date (MM/AAAA)" });
    return;
  }

  const files = (req.files as Express.Multer.File[]) || [];
  let imageKeys: string[] | undefined;
  let uploadedKeys: string[] = [];
  let removedKeys: string[] = [];

  if (req.body.imageOrder !== undefined) {
    const order = parseImageOrder(req.body.imageOrder, existing.images, files.length);
    if (!order) {
      res.status(400).json({ error: "Invalid imageOrder format" });
      return;
    }
    if (files.length > 0) {
      try {
        uploadedKeys = await uploadCarImages(files, s3Config.s3, s3Config.bucket);
      } catch (error) {
        console.error("Failed to upload car images:", error);
        if (error instanceof UnsupportedImageError) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.status(500).json({ error: "Falha ao processar ou guardar as imagens." });
        return;
      }
    }
    imageKeys = order.map((entry) => ("existing" in entry ? entry.existing : uploadedKeys[entry.new]!));
    const keptExisting = new Set(order.flatMap((entry) => ("existing" in entry ? [entry.existing] : [])));
    removedKeys = existing.images.filter((k) => !keptExisting.has(k));
  } else if (files.length > 0) {
    try {
      uploadedKeys = await uploadCarImages(files, s3Config.s3, s3Config.bucket);
    } catch (error) {
      console.error("Failed to upload car images:", error);
      if (error instanceof UnsupportedImageError) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Falha ao processar ou guardar as imagens." });
      return;
    }
    imageKeys = uploadedKeys;
    removedKeys = existing.images;
  } else if (req.body.existingImages) {
    let parsed: string[];
    try {
      parsed = JSON.parse(req.body.existingImages);
    } catch {
      res.status(400).json({ error: "Invalid existingImages format" });
      return;
    }
    imageKeys = parsed.filter((k: string) => existing.images.includes(k));
    removedKeys = existing.images.filter((k) => !imageKeys!.includes(k));
  }

  const updateData: any = {};
  if (req.body.make !== undefined) updateData.make = req.body.make;
  if (req.body.model !== undefined) updateData.model = req.body.model;
  if (req.body.version !== undefined) updateData.version = req.body.version;
  if (req.body.mileage !== undefined) updateData.mileage = Number(req.body.mileage);
  if (req.body.fuel !== undefined) updateData.fuel = req.body.fuel;
  if (req.body.transmission !== undefined) updateData.transmission = req.body.transmission;
  if (req.body.power !== undefined) updateData.power = Number(req.body.power);
  if (req.body.displacement !== undefined) updateData.displacement = Number(req.body.displacement);
  if (req.body.color !== undefined) updateData.color = req.body.color;
  if (req.body.seats !== undefined) updateData.seats = Number(req.body.seats);
  if (req.body.body_type !== undefined) updateData.body_type = req.body.body_type;
  if (req.body.price !== undefined) updateData.price = Number(req.body.price);
  if (req.body.description !== undefined) updateData.description = req.body.description;
  if (req.body.featured !== undefined) updateData.featured = req.body.featured === "true" || req.body.featured === true;
  if (req.body.sold !== undefined) updateData.sold = req.body.sold === "true";
  if (req.body.registration_date !== undefined) updateData.registration_date = req.body.registration_date;
  if (req.body.origin !== undefined) updateData.origin = req.body.origin || null;
  if (req.body.featuresJson !== undefined) {
    const parsedFeatures = parseFeaturesJson(req.body.featuresJson);
    if (!parsedFeatures) {
      if (uploadedKeys.length > 0) {
        await cleanupCarImages(uploadedKeys, s3Config.s3, s3Config.bucket);
      }
      res.status(400).json({ error: "Invalid featuresJson format" });
      return;
    }
    updateData.features = parsedFeatures;
  } else if (req.body.features !== undefined) {
    updateData.features = Array.isArray(req.body.features)
      ? req.body.features
      : [req.body.features];
  }
  if (imageKeys !== undefined) updateData.images = imageKeys;

  let car;
  try {
    car = await updateCar(id, updateData);
  } catch (error) {
    if (uploadedKeys.length > 0) {
      await cleanupCarImages(uploadedKeys, s3Config.s3, s3Config.bucket);
    }
    throw error;
  }
  if (!car && uploadedKeys.length > 0) {
    await cleanupCarImages(uploadedKeys, s3Config.s3, s3Config.bucket);
  }
  if (car && removedKeys.length > 0) {
    await cleanupCarImages(removedKeys, s3Config.s3, s3Config.bucket);
  }
  res.json(car);
});

router.delete("/cars/:id", authenticator, async (req, res) => {
  const id = Number(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid car id" });
    return;
  }

  const existing = await findCarById(id);
  if (!existing) {
    res.status(404).json({ error: "Car not found" });
    return;
  }

  const deleted = await deleteCar(id);
  if (!deleted) {
    res.status(404).json({ error: "Car not found" });
    return;
  }

  await cleanupCarImages(existing.images, s3Config.s3, s3Config.bucket);
  res.json({ success: true });
});

const serveS3Object = async (key: string, req: Request, res: Response): Promise<void> => {
  const controller = new AbortController();
  let body: Readable | undefined;
  const onDisconnect = (): void => {
    if (!res.writableFinished) {
      controller.abort();
      body?.destroy();
      if (!res.destroyed) res.destroy();
    }
  };
  res.on("close", onDisconnect);
  req.on("aborted", onDisconnect);

  try {
    const range = req.headers.range?.trim();
    const requestedRange = range && /^bytes=(?:\d+-\d*|-\d+)$/.test(range) ? range : undefined;
    const response = await s3Config.s3.send(
      new GetObjectCommand({
        Bucket: s3Config.bucket,
        Key: key,
        ...(requestedRange ? { Range: requestedRange } : {}),
      }),
      { abortSignal: controller.signal }
    );
    if (!response.Body) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if (!(response.Body instanceof Readable)) {
      throw new Error("S3 returned a non-streaming response body");
    }
    body = response.Body;
    if (controller.signal.aborted) {
      body.destroy();
      return;
    }

    res.status(response.ContentRange || response.$metadata.httpStatusCode === 206 ? 206 : 200);
    res.setHeader("Content-Type", response.ContentType || "application/octet-stream");
    if (response.ContentLength !== undefined) res.setHeader("Content-Length", response.ContentLength);
    if (response.ContentRange) res.setHeader("Content-Range", response.ContentRange);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    await pipeline(body, res, { signal: controller.signal });
  } catch (error) {
    if (res.destroyed) return;
    if (res.headersSent) {
      res.destroy(error instanceof Error ? error : undefined);
      return;
    }
    const status = error instanceof S3ServiceException ? error.$metadata.httpStatusCode : undefined;
    if (status === 416) {
      try {
        const metadata = await s3Config.s3.send(
          new HeadObjectCommand({ Bucket: s3Config.bucket, Key: key }),
          { abortSignal: controller.signal }
        );
        if (metadata.ContentLength !== undefined) {
          res.setHeader("Content-Range", `bytes */${metadata.ContentLength}`);
        }
      } catch {}
      if (res.destroyed) return;
      res.setHeader("Accept-Ranges", "bytes");
      res.status(416).end();
      return;
    }
    res.status(status === 404 ? 404 : 502).json({
      error: status === 404 ? "Not found" : "Failed to load image",
    });
  } finally {
    res.off("close", onDisconnect);
    req.off("aborted", onDisconnect);
  }
};

router.get("/images/cars/:filename", async (req, res) => {
  const key = `cars/${req.params.filename}`;
  await serveS3Object(key, req, res);
});

router.get("/images/assets/:filename", async (req, res) => {
  const key = `assets/${req.params.filename}`;
  await serveS3Object(key, req, res);
});

export default router;
