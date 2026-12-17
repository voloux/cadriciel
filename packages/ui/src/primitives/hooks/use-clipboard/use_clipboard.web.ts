import { useCallback, useContext } from "react";

import { useMvcController } from "@voloux/ui/core";

import { ClipboardAdapterContext } from "../../context/clipboard_adapter_context.js";
import { ClipboardController } from "../../controllers/clipboard_controller.js";

import type { ClipboardState } from "../../types/clipboard_state.js";

export function useClipboard(resetDelayMs: number = ClipboardController.DEFAULT_RESET_MS): {
  readonly copied: boolean;
  readonly copy: (text: string) => Promise<boolean>;
} {
  const adapter = useContext(ClipboardAdapterContext);
  const [state, controller] = useMvcController<ClipboardState, ClipboardController>(
    () => new ClipboardController(resetDelayMs),
    (ctrl) => {
      ctrl.syncResetDelay(resetDelayMs);
    },
  );

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      let writer: ((value: string) => unknown) | null = null;
      if (adapter !== null) {
        writer = (value: string): unknown => adapter.writeText(value);
      } else if (typeof navigator !== "undefined" && "clipboard" in navigator) {
        writer = async (value: string): Promise<void> => navigator.clipboard.writeText(value);
      }
      return controller.copyWithWriter(text, writer);
    },
    [adapter, controller],
  );

  return { copied: state.copied, copy };
}
