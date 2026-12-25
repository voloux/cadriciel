import { LocaleNumberParser } from "@voloux/ui/core";

export function formatPhoneDisplay(raw: string, dialCode: string): string {
  const digits = LocaleNumberParser.normalizeUnicodeDigits(raw).replaceAll(/\D/g, "");
  if (digits.length === 0) {
    return "";
  }

  const normalizedDial = dialCode.replaceAll(/\D/g, "");
  if (normalizedDial === "1") {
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
