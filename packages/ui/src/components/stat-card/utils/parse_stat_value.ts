import { NUMERIC_STRING_PATTERN } from "../constants/numeric_string_pattern.js";
import { formatAnimatedStatValue } from "./format_animated_stat_value.js";

import type { ParsedStatValue } from "../types/parsed_stat_value.js";

/** Finds the number in a shown value that can count up or down to the next one. */
export function parseStatValue(value: string | number): ParsedStatValue {
  const rawText = String(value);
  const plainText: ParsedStatValue = {
    isNumeric: false,
    target: 0,
    prefix: "",
    suffix: "",
    decimals: 0,
    useGrouping: false,
    rawText,
  };
  const match = NUMERIC_STRING_PATTERN.exec(rawText);
  if (match === null) {
    return plainText;
  }

  const [, prefix = "", numberPart = "", suffix = ""] = match;
  // A comma before three digits separates thousands, any other one the decimals ("12,5 %").
  const hasDecimalComma = /^-?\d+,(?!\d{3}$)\d+$/u.test(numberPart);
  const normalized = hasDecimalComma
    ? numberPart.replace(",", ".")
    : numberPart.replaceAll(",", "");
  const dotIndex = normalized.indexOf(".");
  const parsed: ParsedStatValue = {
    isNumeric: true,
    target: Number(normalized),
    prefix,
    suffix,
    decimals: dotIndex === -1 ? 0 : normalized.length - dotIndex - 1,
    useGrouping: !hasDecimalComma && numberPart.includes(","),
    hasDecimalComma,
    rawText,
  };
  // What would not look the same again, such as "007" or "1,23,456", is shown as it is.
  return formatAnimatedStatValue(parsed, parsed.target) === rawText ? parsed : plainText;
}
