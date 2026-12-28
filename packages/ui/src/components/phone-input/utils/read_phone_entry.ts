import { LocaleNumberParser } from "@voloux/ui/core";

import { formatPhoneDisplay } from "./format_phone_display.js";
import { isEditInside } from "./is_edit_inside.js";

import type { PhoneCountry } from "../types/phone_country.js";
import type { PhoneEntry } from "../types/phone_entry.js";

/**
 * Reads the text of the field after a change. A number that starts with `+` or `00` names its
 * country itself: the field shows the calling code in front of the number, so that it leaves the
 * text. The code of a country that is not among `countries` stays, and so does one that is typed in
 * front of a number, because it may go on.
 */
export function readPhoneEntry(
  text: string,
  previous: string,
  selected: PhoneCountry,
  countries: readonly PhoneCountry[],
): PhoneEntry {
  const plain = LocaleNumberParser.normalizeUnicodeDigits(text);
  const hasPlus = /^[^\d+\uFF0B]*[+\uFF0B]/u.test(plain);
  // The zero of "+44 (0)20 7946 0958" is only dialed within the country.
  const digits = (hasPlus ? plain.replace("(0)", "") : plain).replaceAll(/\D/gu, "");
  if (!hasPlus && !digits.startsWith("00")) {
    const formatted = formatPhoneDisplay(digits, selected.dialCode);
    return { country: selected, formatted, namesCountry: false };
  }

  const number = hasPlus ? digits : digits.slice(2);
  const isInside = isEditInside(previous, text);
  const isPlusAdded = isInside && number === previous.replaceAll(/\D/gu, "");
  let country = selected;
  let codeLength = 0;
  for (const candidate of isInside ? [selected] : [selected, ...countries]) {
    const code = candidate.dialCode.replaceAll(/\D/gu, "");
    if (!isPlusAdded && code.length > codeLength && number.startsWith(code)) {
      country = candidate;
      codeLength = code.length;
    }
  }
  return {
    country,
    formatted:
      codeLength === 0
        ? `+${number}`
        : formatPhoneDisplay(number.slice(codeLength), country.dialCode),
    namesCountry: codeLength > 0,
  };
}
