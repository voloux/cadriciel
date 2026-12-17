import { env as processEnv } from "node:process";

import type { WorkloadIdentityInfo } from "../types/workload_identity_info.js";

export class WorkloadIdentityDetector {
  static detect(
    env: Readonly<Record<string, string | undefined>> = processEnv,
  ): WorkloadIdentityInfo {
    if (
      env["AWS_WEB_IDENTITY_TOKEN_FILE"] !== undefined ||
      env["AWS_CONTAINER_CREDENTIALS_RELATIVE_URI"] !== undefined ||
      env["AWS_LAMBDA_FUNCTION_NAME"] !== undefined
    ) {
      return {
        provider: "aws",
        mechanism: "EKS Pod Identity / IRSA / Lambda Execution Role",
        configSource: "AWS AppConfig / SSM Parameter Store",
        secretSource: "AWS Secrets Manager & AWS KMS",
        dbAuthMode: "RDS IAM Auth Token",
      };
    }

    if (
      env["GOOGLE_CLOUD_PROJECT"] !== undefined ||
      env["K_SERVICE"] !== undefined ||
      env["GCE_METADATA_HOST"] !== undefined
    ) {
      return {
        provider: "gcp",
        mechanism: "GKE Workload Identity Federation / ADC",
        configSource: "Cloud Config / Secret Manager",
        secretSource: "GCP Secret Manager & Cloud KMS",
        dbAuthMode: "Cloud SQL IAM Auth",
      };
    }

    if (
      env["AZURE_FEDERATED_TOKEN_FILE"] !== undefined ||
      env["MSI_ENDPOINT"] !== undefined ||
      env["IDENTITY_ENDPOINT"] !== undefined
    ) {
      return {
        provider: "azure",
        mechanism: "AKS Workload Identity (OIDC) / Managed Identity",
        configSource: "Azure App Configuration",
        secretSource: "Azure Key Vault",
        dbAuthMode: "Microsoft Entra ID DB Token",
      };
    }

    if (env["VAULT_ADDR"] !== undefined || env["KUBERNETES_SERVICE_HOST"] !== undefined) {
      return {
        provider: "kubernetes-vault",
        mechanism: "Projected OIDC ServiceAccount JWT / SPIFFE",
        configSource: "HashiCorp Vault KV / ConfigMap",
        secretSource: "HashiCorp Vault Transit KMS",
        dbAuthMode: "Vault Dynamic Database Leases",
      };
    }

    return {
      provider: "local",
      mechanism: "Developer CLI Session / Local Profile",
      configSource: "platform.local.json",
      secretSource: "Local In-Memory / Dev Vault",
      dbAuthMode: "Local Container / IAM Proxy",
    };
  }
}
