export interface ToastItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone:
    | "neutral"
    | "brand"
    | "secondary"
    | "accent"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "loading";
  readonly durationMs: number;
  readonly remainingMs: number;
  readonly createdAtMs: number;
}
