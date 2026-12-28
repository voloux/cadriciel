import { ColorSpaceController } from "@voloux/ui/tokens";

/**
 * The long, lower-case hex form of a color in any notation: "#25E", "25e", and "rgb(34, 85, 238)"
 * become "#2255ee". Returns `null` for a text that is no color.
 */
export function toHexColor(input: string): string | null {
  const text = input.trim().toLowerCase();
  const digits = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.exec(text)?.[1];
  if (digits !== undefined) {
    const long =
      digits.length < 6 ? Array.from(digits, (digit) => digit.repeat(2)).join("") : digits;
    return `#${long.length === 8 && long.endsWith("ff") ? long.slice(0, 6) : long}`;
  }
  try {
    return ColorSpaceController.oklchToSrgbHex(ColorSpaceController.parseToOklch(text));
  } catch {
    return null;
  }
}
