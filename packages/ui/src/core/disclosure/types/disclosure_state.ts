export interface DisclosureState {
  readonly openIds: readonly string[];
  readonly mode: "single" | "multiple" | "stack";
  readonly collapsible: boolean;
  readonly recessionFactor: number;
}
