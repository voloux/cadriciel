export interface OtpState {
  readonly cells: readonly string[];
  readonly value: string;
  readonly activeIndex: number;
  readonly complete: boolean;
}
