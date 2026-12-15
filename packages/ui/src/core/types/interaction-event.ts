export type InteractionEvent =
  | { readonly type: "POINTER_ENTER"; readonly pointerType?: "fine" | "coarse" | undefined }
  | { readonly type: "POINTER_LEAVE" }
  | {
      readonly type: "POINTER_DOWN";
      readonly pointerType?: "fine" | "coarse" | undefined;
      readonly x?: number | undefined;
      readonly y?: number | undefined;
      readonly timestampMs?: number | undefined;
    }
  | { readonly type: "POINTER_MOVE"; readonly x: number; readonly y: number }
  | { readonly type: "POINTER_UP" }
  | { readonly type: "POINTER_CANCEL" }
  | { readonly type: "FOCUS"; readonly visible: boolean }
  | { readonly type: "BLUR" }
  | { readonly type: "HOLD_TICK"; readonly elapsedMs: number }
  | { readonly type: "SET_SELECTED"; readonly value: boolean }
  | { readonly type: "SET_DISABLED"; readonly value: boolean }
  | { readonly type: "SET_LOADING"; readonly value: boolean }
  | { readonly type: "SET_INVALID"; readonly value: boolean }
  | { readonly type: "RESET" };
