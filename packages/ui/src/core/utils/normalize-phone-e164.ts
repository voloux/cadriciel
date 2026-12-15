export function normalizePhoneE164(
  input: string,
  defaultCountryCallingCode?: string,
): { readonly valid: boolean; readonly e164: string | null } {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return { valid: false, e164: null };
  }

  const hasLeadingPlus = trimmed.startsWith("+");
  const digitsOnly = trimmed.replaceAll(/\D/g, "");

  if (digitsOnly.length === 0) {
    return { valid: false, e164: null };
  }

  let normalizedDigits = digitsOnly;
  if (!hasLeadingPlus) {
    const callingCode = (defaultCountryCallingCode ?? "1").replaceAll(/\D/g, "");
    if (callingCode.length > 0 && !normalizedDigits.startsWith(callingCode)) {
      normalizedDigits = `${callingCode}${normalizedDigits}`;
    }
  }

  if (normalizedDigits.length < 7 || normalizedDigits.length > 15) {
    return { valid: false, e164: null };
  }
  if (normalizedDigits.startsWith("0")) {
    return { valid: false, e164: null };
  }

  return { valid: true, e164: `+${normalizedDigits}` };
}
