import { LocaleNumberParser } from "@voloux/ui/core";

export function formatPhoneDisplay(raw: string, dialCode: string): string {
  const typedDigits = LocaleNumberParser.normalizeUnicodeDigits(raw).replaceAll(/\D/g, "");
  const normalizedDial = dialCode.replaceAll(/\D/g, "");
  const isNorthAmerican = normalizedDial === "1";
  // No area code starts with a 0 or a 1. It is a prefix of the number then.
  const digits =
    isNorthAmerican && typedDigits.length > 10 ? typedDigits.replace(/^[01]/, "") : typedDigits;
  if (digits.length === 0) {
    return "";
  }

  if (isNorthAmerican) {
    if (digits.length <= 3) {
      return digits;
    }
    if (digits.length <= 6) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    }
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }

  const groups: string[] = [];
  for (let index = 0; index < digits.length; index += 3) {
    groups.push(digits.slice(index, index + 3));
  }
  return groups.join(" ");
}
