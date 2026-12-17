import { useEffect, useState } from "react";

import type { RefObject } from "react";

/**
 * Returns `true` when an infinite ambient animation (shimmer, spinner, stripe) should pause because
 * its target element is clipped outside the viewport (`IntersectionObserver`) or the host document
 * is hidden (`document.hidden`).
 */
export function useAnimationPaused(ref?: RefObject<unknown> | null, enabled = true): boolean {
  const [isOffscreen, setIsOffscreen] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);

  useEffect(() => {
    if (!enabled || typeof document === "undefined") {
      return undefined;
    }

    const handleVisibility = (): void => {
      setIsDocumentHidden(document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | undefined;
    const node = ref?.current;
    if (
      typeof IntersectionObserver === "function" &&
      typeof Element !== "undefined" &&
      node instanceof Element
    ) {
      observer = new IntersectionObserver(
        (entries) => {
          const latest = entries.at(-1);
          if (latest !== undefined) {
            setIsOffscreen(!latest.isIntersecting);
          }
        },
        { threshold: 0 },
      );
      observer.observe(node);
    }

    return (): void => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, [enabled, ref]);

  return enabled && (isOffscreen || isDocumentHidden);
}
