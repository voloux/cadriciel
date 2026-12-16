import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { ClipboardAdapterContext } from "../context/clipboard-adapter-context.js";

const DEFAULT_RESET_MS = 2000;

export function useClipboard(resetDelayMs: number = DEFAULT_RESET_MS): {
  readonly copied: boolean;
  readonly copy: (text: string) => Promise<boolean>;
} {
  const adapter = useContext(ClipboardAdapterContext);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      // A host adapter (the same contract native apps provide) takes precedence over the
      // browser clipboard, e.g. inside sandboxed iframes where navigator.clipboard is blocked.
      if (adapter === null && !("clipboard" in navigator)) {
        return false;
      }

      try {
        await (adapter === null ? navigator.clipboard.writeText(text) : adapter.writeText(text));
        setCopied(true);
        if (timerRef.current !== null) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          setCopied(false);
          timerRef.current = null;
        }, resetDelayMs);
        return true;
      } catch {
        return false;
      }
    },
    [adapter, resetDelayMs],
  );

  return { copied, copy };
}
