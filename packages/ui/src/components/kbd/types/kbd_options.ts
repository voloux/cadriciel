import type { KbdProps } from "./kbd_props.js";

export interface KbdOptions {
  readonly platform?: KbdProps["platform"];
  readonly detectedApple: boolean;
  readonly size?: KbdProps["size"];
  readonly pressed?: boolean | undefined;
}
