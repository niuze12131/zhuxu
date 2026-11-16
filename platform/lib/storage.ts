import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

export const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
export const ALLOWED = ["application/pdf", "image/png", "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain", "text/markdown", "application/octet-stream", ""];
export const ALLOWED_EXT = [".pdf", ".docx", ".xlsx", ".png", ".jpg", ".jpeg", ".txt", ".md"];
export function isAllowedType(file: File) {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  return ALLOWED.includes(file.type) || ALLOWED_EXT.includes(ext);
}

/** Server Action 里的 File 与 Node 的 File 不同源，instanceof 不可靠，用鸭子类型判定 */
export function asFile(v: FormDataEntryValue | null): File | null {
  if (!v || typeof v !== "object") return null;
  const anyV = v as unknown as { arrayBuffer?: unknown; size?: unknown; name?: unknown };
  if (typeof anyV.arrayBuffer !== "function" || typeof anyV.size !== "number") return null;
  return v as unknown as File;
}

export async function saveFile(file: File) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const safeName = file.name.replace(/[^\w.\u4e00-\u9fa5-]+/g, "_").slice(0, 80);
  const key = `${randomUUID()}-${safeName}`;
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(UPLOAD_DIR, key), buf);
  return { key, size: buf.byteLength, name: safeName };
}

export async function readStored(key: string) {
  const p = path.join(UPLOAD_DIR, key);
  if (!existsSync(p)) return null;
  return readFile(p);
}

export async function removeStored(key: string) {
  try { await unlink(path.join(UPLOAD_DIR, key)); } catch { /* 忽略 */ }
}
