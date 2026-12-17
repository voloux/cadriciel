import type { BootstrapIconName } from "@voloux/ui/primitives";

export type IconSlotState =
  | { readonly kind: "bootstrap"; readonly name: BootstrapIconName }
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "node" };
