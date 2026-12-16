import { useCallback, useId, useState } from "react";

import type { CSSProperties, ChangeEvent, DragEvent, ReactElement } from "react";

import type { FilePickerPrimitiveProps } from "../types/file-picker-primitive-props.js";

interface ExtractedFile {
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly raw: File;
}

function extractFiles(fileList: FileList | null): readonly ExtractedFile[] {
  if (fileList === null) {
    return [];
  }
  const results: ExtractedFile[] = [];
  for (const file of fileList) {
    results.push({ name: file.name, size: file.size, type: file.type, raw: file });
  }
  return results;
}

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
  const [isDragging, setIsDragging] = useState<boolean>(false);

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
      const files = extractFiles(event.target.files);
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
      if (!isDragging) {
        setIsDragging(true);
        onDragStateChange?.(true);
      }
    },
    [disabled, isDragging, onDragStateChange],
  );

  const handleDragLeave = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      // dragleave bubbles from children and also fires on the zone itself whenever the pointer
      // crosses onto one of its children; only a move to somewhere outside the zone ends the drag
      const nextTarget = event.relatedTarget;
      if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
        return;
      }
      if (isDragging) {
        setIsDragging(false);
        onDragStateChange?.(false);
      }
    },
    [isDragging, onDragStateChange],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>): void => {
      event.preventDefault();
      if (isDragging) {
        setIsDragging(false);
        onDragStateChange?.(false);
      }
      if (disabled === true) {
        return;
      }
      const files = extractFiles(event.dataTransfer.files);
      if (files.length > 0) {
        onFilesSelected?.(files);
      }
    },
    [disabled, isDragging, onDragStateChange, onFilesSelected],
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
      {typeof children === "function" ? children({ openPicker, isDragging }) : children}
    </div>
  );
}
