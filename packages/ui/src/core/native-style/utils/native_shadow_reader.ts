import { CssValueReader } from "../../mvc/utils/css_value_reader.js";
import { UNKNOWN_CSS_FUNCTION } from "../constants/unknown_css_function.js";

/** Reads the part of a CSS `box-shadow` that React Native can draw. */
export class NativeShadowReader {
  static readonly #NUMBER = /^[-+.\d]/u;
  static readonly #LENGTH = /^[-+]?\d*\.?\d+(?:px)?$/u;
  /**
   * React Native draws a shadow as a picture of its whole size. One that covers everything around
   * the element (`0 0 0 9999px`) would not fit into the memory of a phone. `ScrimCutout` draws it.
   */
  static readonly #MAX_LENGTH = 200;

  static read(boxShadow: unknown): string | undefined {
    const shadows = CssValueReader.splitList(boxShadow).filter((shadow) =>
      NativeShadowReader.#isKnown(shadow),
    );
    return shadows.length > 0 ? shadows.join(", ") : undefined;
  }

  static #isKnown(shadow: string): boolean {
    const lengths = CssValueReader.split(shadow).filter((value) =>
      NativeShadowReader.#NUMBER.test(value),
    );
    return (
      lengths.length > 1 &&
      lengths.every(
        (length) =>
          NativeShadowReader.#LENGTH.test(length) &&
          Math.abs(Number.parseFloat(length)) <= NativeShadowReader.#MAX_LENGTH,
      ) &&
      !UNKNOWN_CSS_FUNCTION.test(shadow)
    );
  }
}
