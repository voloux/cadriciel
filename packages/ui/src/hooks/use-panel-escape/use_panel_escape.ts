import { useContext, useEffect, useRef } from "react";

import { FocusScopeDepthContext } from "@voloux/ui/primitives";

import { PanelEscapeController } from "../../shared/controllers/panel_escape_controller.js";

/**
 * Calls `onEscape` when Escape is pressed, no control has used the key, and nothing else is open
 * above the panel. The panel and its control handle the key themselves while they have the focus,
 * and prevent its default.
 */
export function usePanelEscape(
  isOpen: boolean,
  onEscape: ((event: KeyboardEvent) => void) | undefined,
): void {
  const depth = useContext(FocusScopeDepthContext);
  const onEscapeRef = useRef(onEscape);
  const isWatching = isOpen && onEscape !== undefined;

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(
    () =>
      isWatching
        ? PanelEscapeController.watch(depth, (event) => {
            onEscapeRef.current?.(event);
          })
        : undefined,
    [depth, isWatching],
  );
}
