export interface OtpController {
  readonly getCells: () => readonly string[];
  readonly getValue: () => string;
  readonly getActiveIndex: () => number;
  readonly isComplete: () => boolean;
  readonly setCell: (
    index: number,
    rawInput: string,
  ) => { readonly value: string; readonly activeIndex: number };
  readonly paste: (
    rawText: string,
    startIndex?: number,
  ) => { readonly value: string; readonly activeIndex: number };
  readonly backspace: (index: number) => { readonly value: string; readonly activeIndex: number };
  readonly clear: () => void;
}
