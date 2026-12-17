import { useCallback, useContext } from "react";

import { LiveAnnouncerContext } from "../../context/live_announcer_context.js";

export function useLiveAnnouncer(): {
  readonly announce: (message: string, politeness?: "polite" | "assertive") => boolean;
  readonly clear: () => void;
} {
  const controller = useContext(LiveAnnouncerContext);

  const announce = useCallback(
    (message: string, politeness: "polite" | "assertive" = "polite"): boolean =>
      controller.announce(message, politeness),
    [controller],
  );

  const clear = useCallback((): void => {
    controller.clear();
  }, [controller]);

  return { announce, clear };
}
