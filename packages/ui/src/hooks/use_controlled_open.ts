import { useCallback, useEffect, useRef, useState } from "react";

import { createOpenChangeDetails, DevDiagnosticsController } from "@voloux/ui/core";

import type { OpenChangeDetails, OpenChangeReason } from "@voloux/ui/core";

export function useControlledOpen(options: {
  readonly componentName: string;
  readonly open: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
}): {
  readonly open: boolean;
  readonly setOpen: (nextOpen: boolean, reason?: OpenChangeReason, event?: unknown) => boolean;
} {
  const { componentName, open: controlledOpen, defaultOpen, onOpenChange } = options;
  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(defaultOpen === true);
  const isControlled = controlledOpen !== undefined;
  const wasControlledRef = useRef<boolean>(isControlled);
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  useEffect(() => {
    DevDiagnosticsController.warnControlledSwitch(
      componentName,
      "open",
      wasControlledRef.current,
      isControlled,
    );
    wasControlledRef.current = isControlled;
  }, [componentName, isControlled]);

  const setOpen = useCallback(
    (nextOpen: boolean, reason: OpenChangeReason = "programmatic", event?: unknown): boolean => {
      const details = createOpenChangeDetails(reason, event);
      onOpenChangeRef.current?.(nextOpen, details);
      if (details.isCanceled) {
        return false;
      }
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      return true;
    },
    [isControlled],
  );

  return { open: isControlled ? controlledOpen : uncontrolledOpen, setOpen };
}
