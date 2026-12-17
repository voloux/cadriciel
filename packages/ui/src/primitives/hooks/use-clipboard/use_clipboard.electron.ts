import { useCallback, useContext } from "react";

import {
  ElectronAdapterContext,
  ElectronBridgeController,
  useMvcController,
} from "@voloux/ui/core";

import { ClipboardAdapterContext } from "../../context/clipboard_adapter_context.js";
import { ClipboardController } from "../../controllers/clipboard_controller.js";

import type { RuntimePlatformState } from "@voloux/ui/core";

import type { ClipboardState } from "../../types/clipboard_state.js";

export function useClipboard(resetDelayMs: number = ClipboardController.DEFAULT_RESET_MS): {
  readonly copied: boolean;
  readonly copy: (text: string) => Promise<boolean>;
} {
  const adapter = useContext(ClipboardAdapterContext);
  const electronAdapter = useContext(ElectronAdapterContext);
  const [state, controller] = useMvcController<ClipboardState, ClipboardController>(
    () => new ClipboardController(resetDelayMs),
    (ctrl) => {
      ctrl.syncResetDelay(resetDelayMs);
    },
  );
  const [, bridge] = useMvcController<RuntimePlatformState, ElectronBridgeController>(
    () => new ElectronBridgeController(electronAdapter),
    (ctrl) => {
      ctrl.syncAdapter(electronAdapter);
    },
  );

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      if (adapter !== null) {
        return controller.copyWithWriter(text, (value: string): unknown =>
          adapter.writeText(value),
        );
      }

      return controller.copyWithWriter(text, async (value: string): Promise<void> => {
        const wrote = await bridge.writeClipboard(value);
        if (!wrote) {
          throw new Error("Clipboard write unavailable");
        }
      });
    },
    [adapter, bridge, controller],
  );

  return { copied: state.copied, copy };
}
