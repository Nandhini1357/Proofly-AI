import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Private file storage service abstracted for clean migration to Amazon S3.
 * Files are stored outside public/dist directories and served exclusively
 * via ownership-verified backend routes.
 */
const PRIVATE_STORAGE_ROOT = path.resolve(process.cwd(), 'private_uploads');

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function resolveConfinedPath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  const resolved = path.resolve(PRIVATE_STORAGE_ROOT, safeKey);
  if (!resolved.startsWith(PRIVATE_STORAGE_ROOT + path.sep)) {
    throw new Error('Invalid storage path.');
  }
  return resolved;
}

export async function savePrivateFile(
  buffer: Buffer,
  mimeType: string,
  allowedMimes: Set<string> = ALLOWED_DOCUMENT_MIMES,
): Promise<{ storageKey: string; fileSize: number }> {
  if (!allowedMimes.has(mimeType)) {
    throw new Error('Unsupported file type. Allowed formats: PDF, JPG, PNG, WebP.');
  }
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    throw new Error('File size must be between 1 byte and 10 MB.');
  }

  await fs.mkdir(PRIVATE_STORAGE_ROOT, { recursive: true });
  const ext = MIME_TO_EXT[mimeType] || '.bin';
  const storageKey = `${crypto.randomUUID()}${ext}`;
  const fullPath = resolveConfinedPath(storageKey);
  await fs.writeFile(fullPath, buffer);
  return { storageKey, fileSize: buffer.length };
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const fullPath = resolveConfinedPath(storageKey);
  return fs.readFile(fullPath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  try {
    const fullPath = resolveConfinedPath(storageKey);
    await fs.unlink(fullPath);
  } catch {
    // File may already be removed
  }
}
