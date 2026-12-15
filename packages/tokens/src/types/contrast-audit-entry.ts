export interface ContrastAuditEntry {
  readonly pair: string;
  readonly scheme: "light" | "dark";
  readonly foreground: string;
  readonly background: string;
  readonly wcagRatio: number;
  readonly apcaLc: number;
  readonly passed: boolean;
}
