export type NumericKeys<TRecord extends object> = {
  [K in keyof TRecord]: TRecord[K] extends number ? K : never;
}[keyof TRecord];
