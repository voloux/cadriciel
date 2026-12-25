export interface FileUploadPointerEvent {
  readonly pointerId?: number | undefined;
  readonly pointerType?: string | undefined;
  readonly clientX?: number | undefined;
  readonly clientY?: number | undefined;
  readonly currentTarget?: unknown;
}
