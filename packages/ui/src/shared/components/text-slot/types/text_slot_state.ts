export type TextSlotState =
  | { readonly kind: "primitive"; readonly value: string | number }
  | { readonly kind: "node" };
