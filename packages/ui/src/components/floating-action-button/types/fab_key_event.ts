import type { PrimitiveKeyEvent } from "@voloux/ui/primitives";

export type FabKeyEvent = Pick<
  PrimitiveKeyEvent,
  "altKey" | "ctrlKey" | "key" | "metaKey" | "preventDefault" | "stopPropagation"
>;
