// Storage access with two modes.
// Local mode: STORAGE_LOCAL_DIR set. Objects are files under that dir.
// Hosted mode: Floo managed storage over its S3-compatible surface, using
// the STORAGE_*_FILES variables Floo injects for a [managed.files] service.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

export async function putText(key, text) {
  if (process.env.STORAGE_LOCAL_DIR) {
    const p = join(process.env.STORAGE_LOCAL_DIR, key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, text);
    return { key, etag: null };
  }
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const client = new S3Client({
    endpoint: process.env.STORAGE_S3_ENDPOINT_FILES,
    region: process.env.STORAGE_S3_REGION_FILES || "auto",
    credentials: {
      accessKeyId: process.env.STORAGE_S3_ACCESS_KEY_ID_FILES,
      secretAccessKey: process.env.STORAGE_S3_SECRET_ACCESS_KEY_FILES,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const out = await client.send(new PutObjectCommand({
    Bucket: process.env.STORAGE_BUCKET_FILES, Key: key, Body: text,
    ContentType: "text/plain; charset=utf-8",
  }));
  return { key, etag: out.ETag ?? null };
}

export async function getText(key) {
  if (process.env.STORAGE_LOCAL_DIR) {
    const body = await readFile(join(process.env.STORAGE_LOCAL_DIR, key), "utf8");
    return { key, body, etag: null };
  }
  const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
  const client = new S3Client({
    endpoint: process.env.STORAGE_S3_ENDPOINT_FILES,
    region: process.env.STORAGE_S3_REGION_FILES || "auto",
    credentials: {
      accessKeyId: process.env.STORAGE_S3_ACCESS_KEY_ID_FILES,
      secretAccessKey: process.env.STORAGE_S3_SECRET_ACCESS_KEY_FILES,
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  const out = await client.send(new GetObjectCommand({
    Bucket: process.env.STORAGE_BUCKET_FILES, Key: key,
  }));
  return { key, body: await out.Body.transformToString(), etag: out.ETag ?? null };
}
