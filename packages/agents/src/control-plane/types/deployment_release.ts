import type { EnvironmentName } from "./environment_name.js";

export interface DeploymentRelease {
  readonly agentName: string;
  readonly environment: EnvironmentName;
  readonly primaryDigest: string;
  readonly canaryDigest?: string;
  readonly canaryTrafficPercent: number;
  readonly shadowDigest?: string;
  readonly history: readonly string[];
  readonly updatedAtMs: number;
}
