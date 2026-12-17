export interface ToastPromiseMessages<T> {
  readonly loading: string;
  readonly success: string | ((value: T) => string);
  readonly error: string | ((reason: unknown) => string);
  readonly timestampMs?: number | undefined;
}
