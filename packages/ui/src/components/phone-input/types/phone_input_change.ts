export interface PhoneInputChange {
  readonly formatted: string;
  readonly e164: string | null;
  readonly valid: boolean;
  readonly countryCode: string;
  readonly dialCode: string;
}
