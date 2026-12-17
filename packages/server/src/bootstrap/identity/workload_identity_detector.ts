import { env as processEnv } from "node:process";

import type { WorkloadIdentityInfo } from "../types/workload_identity_info.js";

export class WorkloadIdentityDetector {
  static detect(
    env: Readonly<Record<string, string | undefined>> = processEnv,
    options?: { readonly strictWorkloadMarkers?: boolean | undefined },
  ): WorkloadIdentityInfo {
    const strict = options?.strictWorkloadMarkers === true;

    if (
      WorkloadIdentityDetector.#hasNonEmpty(env, "AWS_WEB_IDENTITY_TOKEN_FILE") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "AWS_CONTAINER_CREDENTIALS_FULL_URI") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "AWS_CONTAINER_AUTHORIZATION_TOKEN_FILE") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "AWS_LAMBDA_FUNCTION_NAME")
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
      WorkloadIdentityDetector.#hasNonEmpty(env, "K_SERVICE") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "CLOUD_RUN_JOB") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "GCE_METADATA_HOST") ||
      (!strict && WorkloadIdentityDetector.#hasNonEmpty(env, "GOOGLE_CLOUD_PROJECT"))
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
      WorkloadIdentityDetector.#hasNonEmpty(env, "AZURE_FEDERATED_TOKEN_FILE") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "MSI_ENDPOINT") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "IDENTITY_ENDPOINT") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "CONTAINER_APP_NAME")
    ) {
      return {
        provider: "azure",
        mechanism: "AKS Workload Identity (OIDC) / Managed Identity",
        configSource: "Azure App Configuration",
        secretSource: "Azure Key Vault",
        dbAuthMode: "Microsoft Entra ID DB Token",
      };
    }

    if (
      WorkloadIdentityDetector.#hasNonEmpty(env, "VAULT_ADDR") ||
      WorkloadIdentityDetector.#hasNonEmpty(env, "KUBERNETES_SERVICE_HOST")
    ) {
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

  static #hasNonEmpty(env: Readonly<Record<string, string | undefined>>, key: string): boolean {
    const val = env[key];
    return typeof val === "string" && val.trim().length > 0;
  }
}
