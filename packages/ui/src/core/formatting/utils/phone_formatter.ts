import { LocaleNumberParser } from "./locale_number_parser.js";

import type { PhoneNormalizationResult } from "../types/phone_normalization_result.js";

export class PhoneFormatter {
  static readonly KEEPS_LEADING_ZERO: ReadonlySet<string> = new Set(["39", "378"]);

  static normalizePhoneE164(
    input: string,
    defaultCountryCallingCode?: string,
  ): PhoneNormalizationResult {
    const trimmed = LocaleNumberParser.normalizeUnicodeDigits(input).trim();
    const digitsOnly = trimmed.replaceAll(/\D/g, "");
    if (digitsOnly.length === 0) {
      return { valid: false, e164: null };
    }

    const callingCode = (defaultCountryCallingCode ?? "1").replaceAll(/\D/g, "");
    const normalizedDigits = PhoneFormatter.#toInternationalDigits(
      trimmed,
      digitsOnly,
      callingCode,
    );

    if (normalizedDigits.length < 7 || normalizedDigits.length > 15) {
      return { valid: false, e164: null };
    }
    if (normalizedDigits.startsWith("0")) {
      return { valid: false, e164: null };
    }

    return { valid: true, e164: `+${normalizedDigits}` };
  }

  static #toInternationalDigits(trimmed: string, digitsOnly: string, callingCode: string): string {
    if (trimmed.startsWith("+")) {
      return digitsOnly;
    }
    if (digitsOnly.startsWith("00")) {
      return digitsOnly.slice(2);
    }
    if (callingCode.length === 0) {
      return digitsOnly;
    }
    if (callingCode === "1" && digitsOnly.length === 11 && digitsOnly.startsWith("1")) {
      return digitsOnly;
    }
    const national =
      digitsOnly.startsWith("0") && !PhoneFormatter.KEEPS_LEADING_ZERO.has(callingCode)
        ? digitsOnly.slice(1)
        : digitsOnly;
    return `${callingCode}${national}`;
  }

  normalizePhoneE164(input: string, defaultCountryCallingCode?: string): PhoneNormalizationResult {
    return PhoneFormatter.normalizePhoneE164(input, defaultCountryCallingCode);
  }
}
