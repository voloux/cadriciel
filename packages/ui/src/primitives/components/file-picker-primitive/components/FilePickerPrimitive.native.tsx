import { Box } from "../../box/components/Box.native.js";
import { FilePickerPrimitiveController } from "../controllers/file_picker_primitive_controller.js";

import type { ReactElement } from "react";

import type { FilePickerPrimitiveProps } from "../types/file_picker_primitive_props.js";

export function FilePickerPrimitive(props: FilePickerPrimitiveProps): ReactElement {
  const { ariaLabel, testId, style, children } = props;

  return (
    <Box ariaLabel={ariaLabel} style={style} testId={testId}>
      {typeof children === "function"
        ? children({ openPicker: FilePickerPrimitiveController.noopOpenPicker, isDragging: false })
        : children}
    </Box>
  );
}
