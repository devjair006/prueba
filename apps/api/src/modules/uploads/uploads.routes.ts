import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Router } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import { env } from "../../config/env.js";
import { authenticate } from "../../middleware/auth.js";
import { authorize } from "../../middleware/rbac.js";
import { generateSecureToken } from "../../utils/tokens.js";
import { queueImageOptimization } from "./image-optimization.queue.js";

const uploadPath = path.resolve(process.cwd(), "apps/api/uploads");
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const upload = multer({
  dest: uploadPath,
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

const presignSchema = z.object({
  fileName: z.string().min(1),
  contentType: z.string().min(1)
});

export const uploadsRouter = Router();

uploadsRouter.use(authenticate);

uploadsRouter.post("/uploads/local", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Archivo requerido" });
  }

  const publicUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
  const optimizedUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}.webp`;
  const queuedJob = await queueImageOptimization({
    storedFileName: req.file.filename
  });

  return res.status(201).json({
    fileName: req.file.originalname,
    storedFileName: req.file.filename,
    url: publicUrl,
    optimizedUrl,
    optimizationQueued: Boolean(queuedJob),
    size: req.file.size,
    mimetype: req.file.mimetype
  });
});

uploadsRouter.post("/uploads/presign", authorize("ADMIN", "PROJECT_MANAGER", "DEVELOPER"), async (req, res) => {
  if (env.STORAGE_DRIVER !== "s3") {
    return res.status(400).json({ message: "El driver de storage actual no es S3" });
  }

  const parsed = presignSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Payload inválido", errors: parsed.error.flatten() });
  }

  const { S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_BASE_URL } = env;
  if (!S3_REGION || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    return res.status(400).json({ message: "Faltan variables de entorno de S3" });
  }

  const key = `evidences/${new Date().getFullYear()}/${generateSecureToken(10)}-${parsed.data.fileName}`;

  const client = new S3Client({
    region: S3_REGION,
    credentials: {
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY
    }
  });

  const command = new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    ContentType: parsed.data.contentType
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 1200 });

  return res.json({
    key,
    uploadUrl,
    publicUrl: S3_PUBLIC_BASE_URL ? `${S3_PUBLIC_BASE_URL}/${key}` : null
  });
});
