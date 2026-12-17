import type { FileUploadItem } from "../types/file_upload_item.js";

export function reorderFileItems(
  files: readonly FileUploadItem[],
  fromIndex: number,
  toIndex: number,
): readonly FileUploadItem[] {
  if (
    fromIndex < 0 ||
    fromIndex >= files.length ||
    toIndex < 0 ||
    toIndex >= files.length ||
    fromIndex === toIndex
  ) {
    return files;
  }
  const next = [...files];
  const [moved] = next.splice(fromIndex, 1);
  if (moved === undefined) {
    return files;
  }
  next.splice(toIndex, 0, moved);
  return next;
}
