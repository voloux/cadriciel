export interface AccordionState {
  readonly openIds: readonly string[];
  readonly disabledIndices: readonly number[];
  readonly hoveredId: string | null;
  readonly pressedId: string | null;
  readonly focusedId: string | null;
}
