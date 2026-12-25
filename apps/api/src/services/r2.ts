import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../env.js";

const LOCAL_R2_DIR = resolve(process.cwd(), ".local-r2");

const isR2Configured = Boolean(
  env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY,
);

const s3Client = isR2Configured
  ? new S3Client({
      region: "auto",
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    })
  : null;

export interface StoredObjectResult {
  key: string;
  url: string;
  storage: "r2" | "local";
}

/**
 * Stores binary audio or image assets in Cloudflare R2 (or local `.local-r2` in dev).
 */
export async function putMediaObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<StoredObjectResult> {
  if (s3Client) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    const publicBase = env.R2_PUBLIC_URL || `${env.BETTER_AUTH_URL}/media`;
    return {
      key,
      url: `${publicBase.replace(/\/$/, "")}/${key}`,
      storage: "r2",
    };
  }

  const filePath = join(LOCAL_R2_DIR, key);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, body);

  return {
    key,
    url: `${env.BETTER_AUTH_URL.replace(/\/$/, "")}/media/${key}`,
    storage: "local",
  };
}

/**
 * Reads a media object for the `/media/*` proxy route.
 */
export async function getMediaObject(
  key: string,
): Promise<{ body: Buffer; contentType: string } | null> {
  if (s3Client) {
    try {
      const res = await s3Client.send(
        new GetObjectCommand({
          Bucket: env.R2_BUCKET_NAME,
          Key: key,
        }),
      );
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      return {
        body: Buffer.from(bytes),
        contentType: res.ContentType ?? "application/octet-stream",
      };
    } catch {
      return null;
    }
  }

  try {
    const filePath = join(LOCAL_R2_DIR, key);
    const body = await readFile(filePath);
    const contentType = key.endsWith(".wav")
      ? "audio/wav"
      : key.endsWith(".mp3")
        ? "audio/mpeg"
        : key.endsWith(".svg")
          ? "image/svg+xml"
          : "application/octet-stream";
    return { body, contentType };
  } catch {
    return null;
  }
}

export function resolveMediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (key.startsWith("http://") || key.startsWith("https://")) return key;
  const base = env.R2_PUBLIC_URL || `${env.BETTER_AUTH_URL}/media`;
  return `${base.replace(/\/$/, "")}/${key}`;
}
