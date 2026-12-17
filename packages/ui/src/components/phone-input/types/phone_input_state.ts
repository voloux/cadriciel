export interface PhoneInputState {
  readonly value: string;
  readonly controlledValue: boolean;
  readonly countryCode: string;
  readonly controlledCountryCode: boolean;
  readonly pickerOpen: boolean;
  readonly searchQuery: string;
  readonly activeOptionIndex: number;
  readonly focused: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
}
