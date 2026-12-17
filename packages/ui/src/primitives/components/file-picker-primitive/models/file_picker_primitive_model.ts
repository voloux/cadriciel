import { BaseModel } from "@voloux/ui/core";

import type { FilePickerPrimitiveState } from "../types/file_picker_primitive_state.js";
import type { PickedFileInfo } from "../types/picked_file_info.js";

export class FilePickerPrimitiveModel extends BaseModel<FilePickerPrimitiveState> {
  constructor() {
    super({ isDragging: false });
  }

  static extractFiles(
    fileList: Iterable<{
      readonly name: string;
      readonly size: number;
      readonly type: string;
    }> | null,
  ): readonly PickedFileInfo[] {
    if (fileList === null) {
      return [];
    }
    const results: PickedFileInfo[] = [];
    for (const file of fileList) {
      results.push({ name: file.name, size: file.size, type: file.type, raw: file });
    }
    return results;
  }

  static enrichWithPaths(
    files: readonly PickedFileInfo[],
    resolvePath: (raw: unknown) => string | undefined,
  ): readonly PickedFileInfo[] {
    return files.map((file): PickedFileInfo => {
      if (file.path !== undefined) {
        return file;
      }
      const resolvedPath = resolvePath(file.raw ?? file);
      if (resolvedPath === undefined) {
        return file;
      }
      return { ...file, path: resolvedPath };
    });
  }

  setDragging(isDragging: boolean): boolean {
    if (this.getState().isDragging === isDragging) {
      return false;
    }
    this.setState({ isDragging });
    return true;
  }
}
