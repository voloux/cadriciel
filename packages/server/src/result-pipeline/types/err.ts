export interface Err<TError> {
  readonly ok: false;
  readonly error: TError;
}
