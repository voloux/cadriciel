import type { Ref } from "react";

import type { ResolvedTrigger } from "./resolved_trigger.js";

export interface TriggerContentProps {
  readonly trigger: ResolvedTrigger;
  /** Props for the element or component that was passed as the trigger. */
  readonly slotProps?: Readonly<Record<string, unknown>> | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
