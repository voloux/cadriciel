import type { ReactNode } from "react";

import type { PrimitiveStyle } from "./primitive-style.js";

interface PickedFileInfo {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly raw?: unknown;
}

interface FilePickerRenderControls {
  readonly openPicker: () => void;
  readonly isDragging: boolean;
}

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
