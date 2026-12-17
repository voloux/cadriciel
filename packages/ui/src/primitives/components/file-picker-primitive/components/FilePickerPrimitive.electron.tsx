import { useCallback, useContext } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";

import { FilePickerPrimitiveController } from "../controllers/file_picker_primitive_controller.js";
import { FilePickerPrimitive as WebFilePickerPrimitive } from "./FilePickerPrimitive.web.js";

import type { ReactElement, ReactNode } from "react";

import type { FilePickerPrimitiveProps } from "../types/file_picker_primitive_props.js";
import type { FilePickerRenderControls } from "../types/file_picker_render_controls.js";
import type { PickedFileInfo } from "../types/picked_file_info.js";

export function FilePickerPrimitive(props: FilePickerPrimitiveProps): ReactElement {
  const { accept, multiple, disabled, onFilesSelected, children } = props;
  const electronAdapter = useContext(ElectronAdapterContext);
  const [, bridge] = useMvcController(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );

  const handleFilesSelected = useCallback(
    (files: readonly PickedFileInfo[]): void => {
      if (onFilesSelected === undefined) {
        return;
      }
      const enriched = FilePickerPrimitiveController.enrichWithPaths(files, (raw) =>
        bridge.getFilePath(raw),
      );
      onFilesSelected(enriched);
    },
    [bridge, onFilesSelected],
  );

  const renderElectronChildren = useCallback(
    (controls: FilePickerRenderControls): ReactNode => {
      if (typeof children !== "function") {
        return children;
      }
      const openElectronPicker = (): void => {
        if (disabled === true) {
          return;
        }
        void FilePickerPrimitiveController.openElectronDialog({
          openDialog: async () => bridge.openFileDialog({ accept, multiple }),
          onFilesSelected,
          fallbackOpenPicker: controls.openPicker,
        });
      };
      return children({ openPicker: openElectronPicker, isDragging: controls.isDragging });
    },
    [accept, bridge, children, disabled, multiple, onFilesSelected],
  );

  return (
    <WebFilePickerPrimitive {...props} onFilesSelected={handleFilesSelected}>
      {typeof children === "function" ? renderElectronChildren : children}
    </WebFilePickerPrimitive>
  );
}
