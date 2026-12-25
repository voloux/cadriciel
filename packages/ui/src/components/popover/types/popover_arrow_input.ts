export interface PopoverArrowInput {
  readonly placement: string;
  readonly arrowX: number | null;
  readonly arrowY: number | null;
  readonly floatingWidth: number;
  readonly floatingHeight: number;
  readonly panelRadius: number;
  readonly borderWidth: number;
  /** Edge length of the square that is turned into the arrow, 8 by default. */
  readonly size?: number | undefined;
}
