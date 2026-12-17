import type { PasswordStrengthResult } from "../types/password_strength_result.js";

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (password.length === 0) {
    return { score: 0, level: "empty", tone: "neutral", label: "" };
  }

  let points = 0;
  if (password.length >= 8) {
    points += 1;
  }
  if (password.length >= 12) {
    points += 1;
  }
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
    points += 1;
  }
  if (/\d/.test(password)) {
    points += 1;
  }
  if (/[^a-zA-Z0-9]/.test(password)) {
    points += 1;
  }

  if (points <= 1) {
    return { score: 1, level: "weak", tone: "danger", label: "Weak" };
  }
  if (points === 2) {
    return { score: 2, level: "fair", tone: "warning", label: "Fair" };
  }
  if (points === 3 || points === 4) {
    return { score: 3, level: "good", tone: "success", label: "Good" };
  }
  return { score: 4, level: "strong", tone: "success", label: "Strong" };
}
