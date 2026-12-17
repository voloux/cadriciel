export interface SelectOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
  readonly description?: string | undefined;
  readonly disabled?: boolean | undefined;
}
