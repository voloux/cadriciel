import { NUMERIC_STRING_PATTERN } from "../constants/numeric_string_pattern.js";

import type { ParsedStatValue } from "../types/parsed_stat_value.js";

export function parseStatValue(value: string | number): ParsedStatValue {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return {
        isNumeric: false,
        target: 0,
        prefix: "",
        suffix: "",
        decimals: 0,
        useGrouping: false,
        rawText: String(value),
      };
    }
    const text = String(value);
    const dotIndex = text.indexOf(".");
    return {
      isNumeric: true,
      target: value,
      prefix: "",
      suffix: "",
      decimals: dotIndex === -1 ? 0 : text.length - dotIndex - 1,
      useGrouping: false,
      rawText: text,
    };
  }

  const match = NUMERIC_STRING_PATTERN.exec(value);
  if (match === null) {
    return {
      isNumeric: false,
      target: 0,
      prefix: "",
      suffix: "",
      decimals: 0,
      useGrouping: false,
      rawText: value,
    };
  }

  const prefix = match[1] ?? "";
  const numberPart = match[2] ?? "";
  const suffix = match[3] ?? "";
  const normalized = numberPart.replaceAll(",", "");
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return {
      isNumeric: false,
      target: 0,
      prefix: "",
      suffix: "",
      decimals: 0,
      useGrouping: false,
      rawText: value,
    };
  }

  const dotIndex = normalized.indexOf(".");
  return {
    isNumeric: true,
    target: parsed,
    prefix,
    suffix,
    decimals: dotIndex === -1 ? 0 : normalized.length - dotIndex - 1,
    useGrouping: numberPart.includes(","),
    rawText: value,
  };
}
