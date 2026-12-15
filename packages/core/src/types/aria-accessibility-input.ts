export interface AriaAccessibilityInput {
  readonly role?: string | undefined;
  readonly "aria-label"?: string | undefined;
  readonly "aria-disabled"?: boolean | undefined;
  readonly "aria-selected"?: boolean | undefined;
  readonly "aria-checked"?: boolean | "mixed" | undefined;
  readonly "aria-busy"?: boolean | undefined;
  readonly "aria-expanded"?: boolean | undefined;
  readonly "aria-valuemin"?: number | undefined;
  readonly "aria-valuemax"?: number | undefined;
  readonly "aria-valuenow"?: number | undefined;
  readonly "aria-valuetext"?: string | undefined;
}
