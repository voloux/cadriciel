import type { PhoneCountry } from "../types/phone_country.js";

export const defaultPhoneCountries: readonly PhoneCountry[] = [
  { code: "US", name: "United States", dialCode: "+1", flag: "US" },
  { code: "CA", name: "Canada", dialCode: "+1", flag: "CA" },
  { code: "GB", name: "United Kingdom", dialCode: "+44", flag: "GB" },
  { code: "DE", name: "Germany", dialCode: "+49", flag: "DE" },
  { code: "FR", name: "France", dialCode: "+33", flag: "FR" },
  { code: "AU", name: "Australia", dialCode: "+61", flag: "AU" },
  { code: "JP", name: "Japan", dialCode: "+81", flag: "JP" },
  { code: "IN", name: "India", dialCode: "+91", flag: "IN" },
  { code: "BR", name: "Brazil", dialCode: "+55", flag: "BR" },
  { code: "MX", name: "Mexico", dialCode: "+52", flag: "MX" },
];
