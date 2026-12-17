import { BaseController } from "@voloux/ui/core";

import { FilePickerPrimitiveModel } from "../models/file_picker_primitive_model.js";

import type { FilePickerPrimitiveState } from "../types/file_picker_primitive_state.js";
import type { PickedFileInfo } from "../types/picked_file_info.js";

export class FilePickerPrimitiveController extends BaseController<
  FilePickerPrimitiveState,
  FilePickerPrimitiveModel
> {
  constructor() {
    super(new FilePickerPrimitiveModel());
  }

  static extractFiles(
    fileList: Iterable<{
      readonly name: string;
      readonly size: number;
      readonly type: string;
    }> | null,
  ): readonly PickedFileInfo[] {
    return FilePickerPrimitiveModel.extractFiles(fileList);
  }

  static enrichWithPaths(
    files: readonly PickedFileInfo[],
    resolvePath: (raw: unknown) => string | undefined,
  ): readonly PickedFileInfo[] {
    return FilePickerPrimitiveModel.enrichWithPaths(files, resolvePath);
  }

  static noopOpenPicker(): void {
    // File picking on React Native requires a host document/media picker integration.
  }

  static async openElectronDialog(params: {
    readonly openDialog: () => Promise<readonly PickedFileInfo[] | null>;
    readonly onFilesSelected: ((files: readonly PickedFileInfo[]) => void) | undefined;
    readonly fallbackOpenPicker: () => void;
  }): Promise<void> {
    try {
      const selected = await params.openDialog();
      if (selected === null) {
        params.fallbackOpenPicker();
        return;
      }
      if (selected.length > 0) {
        params.onFilesSelected?.(selected);
      }
    } catch {
      params.fallbackOpenPicker();
    }
  }

  setDragging(isDragging: boolean, onDragStateChange?: (dragging: boolean) => void): void {
    if (this.model.setDragging(isDragging)) {
      onDragStateChange?.(isDragging);
    }
  }
}
