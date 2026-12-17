import { useMemo } from "react";

import { TooltipGroupController } from "@voloux/ui/core";
import { useVolouxConfig } from "@voloux/ui/surface";

import { TooltipGroupContext } from "../context/tooltip_group_context.js";

import type { ReactElement } from "react";

import type { TooltipGroupProps } from "../types/tooltip_group_props.js";

export function TooltipGroup(props: TooltipGroupProps): ReactElement {
  const config = useVolouxConfig();
  const warmupDelayMs = props.warmupDelayMs ?? config.defaults.tooltip.warmupDelayMs;
  const cooldownMs = props.cooldownMs ?? config.defaults.tooltip.cooldownMs;

  const groupController = useMemo(
    () => new TooltipGroupController({ warmupDelayMs, cooldownWindowMs: cooldownMs }),
    [cooldownMs, warmupDelayMs],
  );

  return <TooltipGroupContext value={groupController}>{props.children}</TooltipGroupContext>;
}
