export interface WorkloadIdentityInfo {
  readonly provider: "aws" | "gcp" | "azure" | "kubernetes-vault" | "local";
  readonly mechanism: string;
  readonly configSource: string;
  readonly secretSource: string;
  readonly dbAuthMode: string;
}
