import { useLayoutEffect, useMemo, useState } from "react";

import { TriggerController } from "../controllers/trigger_controller.js";

import type { ReactNode } from "react";

import type { ResolvedTrigger } from "../types/resolved_trigger.js";
import type { TriggerKind } from "../types/trigger_kind.js";

/**
 * Tells whether a trigger takes the press itself or needs a button around it. `guess` tells it for
 * a component until it is drawn, so also in the markup of a server.
 */
export function useTrigger(
  trigger: ReactNode,
  guess?: (content: ReactNode) => TriggerKind,
): ResolvedTrigger {
  const { content, wrappers } = TriggerController.unwrap(trigger);
  const [drawnKind, setDrawnKind] = useState(() => guess?.(content) ?? "control");
  const controller = useMemo(() => new TriggerController(setDrawnKind), []);
  const isComponent = TriggerController.isComponent(content);

  // Before the browser paints, also when the app passes another trigger.
  useLayoutEffect(() => {
    controller.readContent();
  });

  return {
    content,
    wrappers,
    kind: isComponent ? drawnKind : TriggerController.resolveKind(content),
    isComponent,
    attachNode: isComponent ? controller.attachNode : undefined,
    controller,
  };
}
