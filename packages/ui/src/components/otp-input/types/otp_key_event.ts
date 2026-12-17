export interface OtpKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
}
