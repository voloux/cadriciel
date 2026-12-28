import type { TriggerController } from "../controllers/trigger_controller.js";
import type { TriggerKind } from "./trigger_kind.js";
import type { UnwrappedTrigger } from "./unwrapped_trigger.js";

export interface ResolvedTrigger extends UnwrappedTrigger {
  readonly kind: TriggerKind;
  /** Whether only the drawn component tells the kind, so that the kind can change. */
  readonly isComponent: boolean;
  /** Ref for the element around a component. */
  readonly attachNode: ((node: unknown) => void) | undefined;
  readonly controller: TriggerController;
}
