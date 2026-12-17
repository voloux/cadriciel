export interface SecretLease {
  readonly leaseId: string;
  readonly secretName: string;
  readonly value: string;
  readonly issuedForNhi: string;
  readonly subjectUserId?: string;
  readonly scopes: readonly string[];
  readonly expiresAtMs: number;
}
