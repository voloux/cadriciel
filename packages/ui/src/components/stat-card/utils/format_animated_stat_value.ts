import type { ParsedStatValue } from "../types/parsed_stat_value.js";

export function formatAnimatedStatValue(parsed: ParsedStatValue, animatedValue: number): string {
  if (!parsed.isNumeric) {
    return parsed.rawText;
  }
  const rounded =
    parsed.decimals > 0
      ? Number(animatedValue.toFixed(parsed.decimals))
      : Math.round(animatedValue);
  if (parsed.useGrouping) {
    const formatted = rounded.toLocaleString("en-US", {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals,
    });
    return `${parsed.prefix}${formatted}${parsed.suffix}`;
  }
  const formatted = parsed.decimals > 0 ? rounded.toFixed(parsed.decimals) : String(rounded);
  const localized = parsed.hasDecimalComma === true ? formatted.replace(".", ",") : formatted;
  return `${parsed.prefix}${localized}${parsed.suffix}`;
}
