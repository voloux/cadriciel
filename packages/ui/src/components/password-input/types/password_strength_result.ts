export interface PasswordStrengthResult {
  readonly score: 0 | 1 | 2 | 3 | 4;
  readonly level: "empty" | "weak" | "fair" | "good" | "strong";
  readonly tone: "neutral" | "danger" | "warning" | "success";
  readonly label: string;
}
