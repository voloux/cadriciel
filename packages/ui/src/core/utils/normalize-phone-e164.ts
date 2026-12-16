/** Calling codes whose national numbers keep their leading zero in E.164 (Italy, San Marino). */
const KEEPS_LEADING_ZERO: ReadonlySet<string> = new Set(["39", "378"]);

function toInternationalDigits(trimmed: string, digitsOnly: string, callingCode: string): string {
  // Explicit international forms: "+44 20 ..." or the "00" international call prefix.
  if (trimmed.startsWith("+")) {
    return digitsOnly;
  }
  if (digitsOnly.startsWith("00")) {
    return digitsOnly.slice(2);
  }
  if (callingCode.length === 0) {
    return digitsOnly;
  }
  // North American numbers are always ten digits, so eleven digits starting with 1 already
  // carry the country code ("1 415 555 2671").
  if (callingCode === "1" && digitsOnly.length === 11 && digitsOnly.startsWith("1")) {
    return digitsOnly;
  }
  // Everything else is a national number. It is never inspected for the calling code: national
  // numbers routinely begin with the same digits (Indian mobiles with 91, Singapore landlines
  // with 65), and treating those as "already international" silently dropped the real prefix.
  const national =
    digitsOnly.startsWith("0") && !KEEPS_LEADING_ZERO.has(callingCode)
      ? digitsOnly.slice(1)
      : digitsOnly;
  return `${callingCode}${national}`;
}

/**
 * Normalizes user-entered phone text to E.164. Input starting with `+` or `00` is read as a full
 * international number; anything else is read as a national number for `defaultCountryCallingCode`
 * (default `"1"`), with a single trunk `0` removed. The result is structurally validated (7–15
 * digits, no leading zero) — it is not checked against per-country numbering plans.
 */
export function normalizePhoneE164(
  input: string,
  defaultCountryCallingCode?: string,
): { readonly valid: boolean; readonly e164: string | null } {
  const trimmed = input.trim();
  const digitsOnly = trimmed.replaceAll(/\D/g, "");
  if (digitsOnly.length === 0) {
    return { valid: false, e164: null };
  }

  const callingCode = (defaultCountryCallingCode ?? "1").replaceAll(/\D/g, "");
  const normalizedDigits = toInternationalDigits(trimmed, digitsOnly, callingCode);

  if (normalizedDigits.length < 7 || normalizedDigits.length > 15) {
    return { valid: false, e164: null };
  }
  if (normalizedDigits.startsWith("0")) {
    return { valid: false, e164: null };
  }

  return { valid: true, e164: `+${normalizedDigits}` };
}
