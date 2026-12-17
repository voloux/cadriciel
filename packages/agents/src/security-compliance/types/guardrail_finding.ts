export interface GuardrailFinding {
  readonly kind: "secret" | "pii" | "prompt_injection" | "schema_violation";
  readonly ruleId: string;
  readonly severity: "low" | "medium" | "high" | "critical";
  readonly detail: string;
}
