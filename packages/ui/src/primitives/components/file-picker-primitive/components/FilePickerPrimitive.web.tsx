import { useCallback, useId } from "react";

import { useMvcController } from "@voloux/ui/core";

import { FilePickerPrimitiveController } from "../controllers/file_picker_primitive_controller.js";

import type { ChangeEvent, CSSProperties, DragEvent, ReactElement } from "react";

import type { FilePickerPrimitiveProps } from "../types/file_picker_primitive_props.js";
import type { FilePickerPrimitiveState } from "../types/file_picker_primitive_state.js";

export function FilePickerPrimitive(props: FilePickerPrimitiveProps): ReactElement {
  const {
    accept,
    multiple,
    disabled,
    ariaLabel,
    testId,
    style,
    onFilesSelected,
    onDragStateChange,
    children,
  } = props;

  const inputId = useId();
  const [state, controller] = useMvcController<
    FilePickerPrimitiveState,
    FilePickerPrimitiveController
  >(() => new FilePickerPrimitiveController());

  const openPicker = useCallback((): void => {
    if (disabled === true || typeof document === "undefined") {
      return;
    }
    const input = document.querySelector(`[data-vx-file-input="${inputId}"]`);
    if (input instanceof HTMLInputElement) {
      input.click();
    }
  }, [disabled, inputId]);

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      if (disabled === true) {
        return;
      }
      const files = FilePickerPrimitiveController.extractFiles(event.target.files);
      if (files.length > 0) {
        onFilesSelected?.(files);
      }
      if (typeof document !== "undefined") {
        const input = document.querySelector(`[data-vx-file-input="${inputId}"]`);
        if (input instanceof HTMLInputElement) {
          input.value = "";
        }
      }
    },
    [disabled, inputId, onFilesSelected],
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      if (disabled === true) {
        return;
      }
      controller.setDragging(true, onDragStateChange);
    },
    [controller, disabled, onDragStateChange],
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      // dragleave bubbles from children and also fires on the zone itself whenever the pointer
      // crosses onto one of its children; only a move to somewhere outside the zone ends the drag
      const nextTarget = event.relatedTarget;
      if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
        return;
      }
      controller.setDragging(false, onDragStateChange);
    },
    [controller, onDragStateChange],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      controller.setDragging(false, onDragStateChange);
      if (disabled === true) {
        return;
      }
      const files = FilePickerPrimitiveController.extractFiles(event.dataTransfer.files);
      if (files.length > 0) {
        onFilesSelected?.(files);
      }
    },
    [controller, disabled, onDragStateChange, onFilesSelected],
  );

  const cssStyle: CSSProperties | undefined = style;

  return (
    <div
      aria-label={ariaLabel}
      data-testid={testId}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={cssStyle}
    >
      <input
        accept={accept}
        aria-hidden="true"
        data-vx-file-input={inputId}
        disabled={disabled === true}
        id={inputId}
        multiple={multiple === true}
        onChange={handleChange}
        style={{ display: "none" }}
        tabIndex={-1}
        type="file"
      />
      {typeof children === "function"
        ? children({ openPicker, isDragging: state.isDragging })
        : children}
    </div>
  );
}
