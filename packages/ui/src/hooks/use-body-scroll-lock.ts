import { useEffect } from "react";

let activeBodyScrollLocks = 0;
let previousBodyOverflow: string | null = null;

function isHostDocument(value: Document | null | undefined): value is Document {
  return value !== undefined && value !== null;
}

function getHostDocument(): Document | undefined {
  if ("document" in globalThis && isHostDocument(globalThis.document)) {
    return globalThis.document;
  }
  return undefined;
}

export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) {
      return undefined;
    }

    const hostDocument = getHostDocument();
    if (hostDocument === undefined) {
      return undefined;
    }

    if (activeBodyScrollLocks === 0) {
      previousBodyOverflow = hostDocument.body.style.overflow;
      hostDocument.body.style.overflow = "hidden";
    }
    activeBodyScrollLocks += 1;

    return (): void => {
      activeBodyScrollLocks = Math.max(0, activeBodyScrollLocks - 1);
      if (activeBodyScrollLocks === 0) {
        hostDocument.body.style.overflow = previousBodyOverflow ?? "";
        previousBodyOverflow = null;
      }
    };
  }, [locked]);
}
