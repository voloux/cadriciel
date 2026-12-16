import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { ClipboardAdapterContext } from "../context/clipboard-adapter-context.js";

const DEFAULT_RESET_MS = 2000;

let hasWarnedAboutMissingAdapter = false;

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
      if (text.length === 0) {
        return false;
      }
      // React Native ships no clipboard module. Without a host adapter nothing can be copied, so
      // the copy is reported as failed rather than showing a "Copied" confirmation for a no-op.
      if (adapter === null) {
        if (!hasWarnedAboutMissingAdapter) {
          hasWarnedAboutMissingAdapter = true;
          console.warn(
            "[voloux] Copy was requested but no clipboard adapter is available. Provide one with <ClipboardAdapterContext value={{ writeText }}> at the app root.",
          );
        }
        return false;
      }
      try {
        await adapter.writeText(text);
      } catch {
        return false;
      }
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, resetDelayMs);
      return true;
    },
    [adapter, resetDelayMs],
  );

  return { copied, copy };
}
