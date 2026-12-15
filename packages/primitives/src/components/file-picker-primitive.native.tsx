import { Box } from "./box.native.js";

import type { ReactElement } from "react";

import type { FilePickerPrimitiveProps } from "../types/file-picker-primitive-props.js";

function noop(): void {
  // File picking on React Native requires a host document/media picker integration.
}

export function FilePickerPrimitive(props: FilePickerPrimitiveProps): ReactElement {
  const { ariaLabel, testId, style, children } = props;

  return (
    <Box ariaLabel={ariaLabel} style={style} testId={testId}>
      {typeof children === "function"
        ? children({ openPicker: noop, isDragging: false })
        : children}
    </Box>
  );
}
