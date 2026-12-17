export interface Ok<TValue> {
  readonly ok: true;
  readonly value: TValue;
}
