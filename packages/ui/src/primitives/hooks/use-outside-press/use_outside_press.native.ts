import type { RefObject } from "react";

export function useOutsidePress(
  _ref: RefObject<unknown> | ReadonlyArray<RefObject<unknown>>,
  _onOutsidePress: () => void,
  _enabled = true,
  _options?: {
    readonly mode?: "pass-through" | "consume" | undefined;
    readonly isModal?: boolean | undefined;
  },
): void {
  // On React Native, outside presses are handled by modal backdrop pressables.
}
