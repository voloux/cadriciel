/** Reads the CSS property `touch-action`. */
export class TouchActionResolver {
  /** The values that leave an axis to the browser. */
  static readonly #SCROLLED_AXES = {
    horizontal: ["pan-x", "pan-left", "pan-right"],
    vertical: ["pan-y", "pan-up", "pan-down"],
  } as const;

  /** Whether an element with this `touch-action` handles drags along the axis itself. */
  static claimsAxis(touchAction: string | undefined, axis: "horizontal" | "vertical"): boolean {
    const values = (touchAction ?? "").split(" ");
    const scrolled: readonly string[] = TouchActionResolver.#SCROLLED_AXES[axis];
    return (
      values.some(
        (value) => value === "none" || value === "pinch-zoom" || value.startsWith("pan-"),
      ) && !values.some((value) => scrolled.includes(value))
    );
  }

  static claimsBothAxes(touchAction: string | undefined): boolean {
    return (
      TouchActionResolver.claimsAxis(touchAction, "horizontal") &&
      TouchActionResolver.claimsAxis(touchAction, "vertical")
    );
  }
}
