import type { DocState, BatesConfig } from '../types';
import { documentStamps } from './bates';

/**
 * Compute the start cursor for a given file in the batch queue,
 * based on files that appear before it and the global batesCursor.
 * Respects skipFirstPage for each prior file.
 */
export function fileStartCursor(
  files: DocState[],
  batesConfig: BatesConfig,
  batesCursor: number,
  targetFileKey: string,
): number {
  if (!batesConfig.enabled) return batesCursor;

  let cursor = batesCursor;
  let found = false;
  for (const f of files) {
    if (f.fileKey === targetFileKey) {
      found = true;
      break;
    }
    const { endCursor } = documentStamps(batesConfig, f.pageCount, cursor);
    cursor = endCursor;
  }
  if (!found) return batesCursor;
  return cursor;
}