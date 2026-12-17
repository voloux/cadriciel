import type { ReactNode } from "react";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { FilePickerRenderControls } from "./file_picker_render_controls.js";
import type { PickedFileInfo } from "./picked_file_info.js";

export interface FilePickerPrimitiveProps {
  readonly accept?: string | undefined;
  readonly multiple?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onFilesSelected?: ((files: readonly PickedFileInfo[]) => void) | undefined;
  readonly onDragStateChange?: ((dragging: boolean) => void) | undefined;
  readonly children?: ReactNode | ((controls: FilePickerRenderControls) => ReactNode) | undefined;
}
