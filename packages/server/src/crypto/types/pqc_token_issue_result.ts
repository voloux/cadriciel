export interface PqcTokenIssueResult {
  readonly token: string;
  readonly format: "jose-ml-dsa" | "opaque-reference";
  readonly algorithm: string;
  readonly keyId: string;
  readonly byteLength: number;
}
