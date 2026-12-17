import type { ResizeHandleHandlers } from "./resize_handle_handlers.js";

export interface ResizeHandleResult {
  readonly isResizing: boolean;
  readonly showHud: boolean;
  readonly hudLabel: string;
  readonly hitWidthPx: number;
  readonly handlers: ResizeHandleHandlers;
}
