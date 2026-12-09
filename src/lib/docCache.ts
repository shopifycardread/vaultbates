/**
 * In-memory document registry. Original PDF bytes live here (never sent
 * anywhere) so the exporter can re-parse them with pdf-lib without any
 * network round-trip. Bounded by user session; clearing the queue or
 * reloading the tab frees the memory.
 */

export interface DocRecord {
  fileKey: string;
  fileName: string;
  /** Original PDF bytes, in memory only. */
  bytes: ArrayBuffer;
}

const records = new Map<string, DocRecord>();

let seq = 0;

export function fileKey(name: string): string {
  // Name + a per-session counter: two uploads of the same filename stay
  // distinct documents in the batch queue.
  seq += 1;
  return `${name}#${seq}`;
}

export function registerDoc(name: string, bytes: ArrayBuffer): string {
  const key = fileKey(name);
  records.set(key, { fileKey: key, fileName: name, bytes });
  return key;
}

export function getRecord(key: string): DocRecord | undefined {
  return records.get(key);
}

export function forgetDoc(key: string): void {
  records.delete(key);
}

export function forgetMany(keys: string[]): void {
  for (const k of keys) records.delete(k);
}
