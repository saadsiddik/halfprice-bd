import "server-only";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import sharp from "sharp";

/**
 * File storage. Local disk by default (works on cPanel / VPS).
 * Swap for Cloudflare R2 / Cloudinary later behind the same functions.
 *
 * Keys look like "avatars/ab12cd34.webp". Public folders are served by /api/files/<key>;
 * private folders (ID documents, price receipts) only to their owner and staff.
 */
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads");
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export const FOLDERS = {
  avatars: { private: false, width: 512, height: 512, fit: "cover" as const },
  "id-docs": { private: true, width: 2000, height: 2000, fit: "inside" as const },
  listings: { private: false, width: 1600, height: 1600, fit: "inside" as const },
  proofs: { private: true, width: 2000, height: 2000, fit: "inside" as const },
  chat: { private: true, width: 1600, height: 1600, fit: "inside" as const },
  banners: { private: false, width: 1800, height: 700, fit: "cover" as const },
};
export type Folder = keyof typeof FOLDERS;

const KEY_RE = /^(avatars|id-docs|listings|proofs|chat|banners)\/[a-f0-9]{24}\.webp$/;
export const isValidKey = (key: string) => KEY_RE.test(key);
export const isPrivateKey = (key: string) => FOLDERS[key.split("/")[0] as Folder]?.private ?? true;
export const publicUrl = (key: string) => `/api/files/${key}`;

export class UploadError extends Error {
  constructor(public code: "too_large" | "not_image" | "empty") {
    super(code);
  }
}

/** Validate, auto-rotate, resize, strip EXIF/GPS (sharp drops metadata by default), re-encode to WebP. */
export async function saveImage(file: File, folder: Folder): Promise<string> {
  if (!file || file.size === 0) throw new UploadError("empty");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("too_large");

  const input = Buffer.from(await file.arrayBuffer());
  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new UploadError("not_image");
  }
  if (!meta.format || !["jpeg", "png", "webp", "gif", "heif", "avif"].includes(meta.format)) {
    throw new UploadError("not_image");
  }

  const cfg = FOLDERS[folder];
  const output = await sharp(input)
    .rotate()
    .resize(cfg.width, cfg.height, { fit: cfg.fit, withoutEnlargement: cfg.fit === "inside" })
    .webp({ quality: 82 })
    .toBuffer();

  const key = `${folder}/${randomBytes(12).toString("hex")}.webp`;
  const full = path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(full), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ full, output);
  return key;
}

export async function readStored(key: string) {
  if (!isValidKey(key)) return null;
  try {
    return await readFile(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, key));
  } catch {
    return null;
  }
}

export async function deleteStored(key: string | null | undefined) {
  if (!key || !isValidKey(key)) return;
  await unlink(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ UPLOAD_DIR, key)).catch(() => {});
}

/** avatarUrl is stored as "/api/files/avatars/…"; get the key back. */
export function keyFromUrl(url: string | null | undefined) {
  if (!url?.startsWith("/api/files/")) return null;
  const key = url.slice("/api/files/".length);
  return isValidKey(key) ? key : null;
}
