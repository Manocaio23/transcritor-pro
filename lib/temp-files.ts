import fs from 'fs';
import path from 'path';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';

export function getTempFilePath(extension: string): string {
  return path.join(os.tmpdir(), `transcritor-${uuidv4()}.${extension}`);
}

export async function saveUploadedFile(buffer: Buffer, extension: string): Promise<string> {
  const filePath = getTempFilePath(extension);
  await fs.promises.writeFile(filePath, buffer);
  return filePath;
}

export async function cleanupFiles(...filePaths: (string | null)[]): Promise<void> {
  await Promise.allSettled(
    filePaths
      .filter((p): p is string => p !== null)
      .map((p) => fs.promises.unlink(p).catch(() => {}))
  );
}
