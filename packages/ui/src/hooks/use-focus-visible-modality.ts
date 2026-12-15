import { useCallback, useEffect, useMemo } from "react";

type InputModality = "keyboard" | "pointer";

let lastInputModality: InputModality = "keyboard";
let modalityListenerCount = 0;

function isHostDocument(value: Document | null | undefined): value is Document {
  return value !== undefined && value !== null;
}

function getHostDocument(): Document | undefined {
  if ("document" in globalThis && isHostDocument(globalThis.document)) {
    return globalThis.document;
  }
  return undefined;
}

function handleGlobalKeyDown(event: KeyboardEvent): void {
  if (event.metaKey || event.altKey || event.ctrlKey) {
    return;
  }
  lastInputModality = "keyboard";
}

function handleGlobalPointerDown(): void {
  lastInputModality = "pointer";
}

export function useFocusVisibleModality(visibility: "keyboard-only" | "always"): {
  readonly shouldShowFocusRing: () => boolean;
} {
  useEffect(() => {
    const hostDocument = getHostDocument();
    if (hostDocument === undefined) {
      return undefined;
    }

    if (modalityListenerCount === 0) {
      hostDocument.addEventListener("keydown", handleGlobalKeyDown, true);
      hostDocument.addEventListener("pointerdown", handleGlobalPointerDown, true);
    }
    modalityListenerCount += 1;

    return (): void => {
      modalityListenerCount = Math.max(0, modalityListenerCount - 1);
      if (modalityListenerCount === 0) {
        hostDocument.removeEventListener("keydown", handleGlobalKeyDown, true);
        hostDocument.removeEventListener("pointerdown", handleGlobalPointerDown, true);
      }
    };
  }, []);

  const shouldShowFocusRing = useCallback((): boolean => {
    if (visibility === "always") {
      return true;
    }
    return lastInputModality === "keyboard";
  }, [visibility]);

  return useMemo(() => ({ shouldShowFocusRing }), [shouldShowFocusRing]);
}
