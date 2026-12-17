import { createAgentError, err, ok } from "../../contracts/index.js";
import { SkillPackageParser } from "./skill_package_parser.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { SandboxManager } from "../sandbox/sandbox_manager.js";
import type { SkillBundle } from "../types/skill_bundle.js";
import type { SkillDiscoveryEntry } from "../types/skill_discovery_entry.js";

export class AgentSkillsManager {
  readonly #skills = new Map<string, SkillBundle>();
  readonly #activeSkillsByRun = new Map<string, string[]>();
  readonly #maxActiveSkillsPerRun: number;
  readonly #sandboxManager?: SandboxManager;

  constructor(options?: {
    readonly maxActiveSkillsPerRun?: number;
    readonly sandboxManager?: SandboxManager;
  }) {
    this.#maxActiveSkillsPerRun = options?.maxActiveSkillsPerRun ?? 3;
    if (options?.sandboxManager !== undefined) {
      this.#sandboxManager = options.sandboxManager;
    }
  }

  registerSkillFromMd(input: {
    readonly skillMd: string;
    readonly scripts?: Readonly<Record<string, string>>;
    readonly references?: Readonly<Record<string, string>>;
    readonly assets?: Readonly<Record<string, string>>;
    readonly expectedDigestSha256?: string;
  }): Result<SkillBundle, AgentPlatformError> {
    const parsed = SkillPackageParser.parseSkillMd(input);
    if (!parsed.ok) {
      return err(parsed.error);
    }
    if (
      input.expectedDigestSha256 !== undefined &&
      parsed.value.digestSha256 !== input.expectedDigestSha256
    ) {
      return err(
        createAgentError(
          "SCHEMA_DRIFT_QUARANTINED",
          `Skill "${parsed.value.name}" digest mismatch (expected ${input.expectedDigestSha256}, got ${parsed.value.digestSha256}).`,
        ),
      );
    }
    this.#skills.set(parsed.value.name, parsed.value);
    return ok(parsed.value);
  }

  // Tier 1: Lightweight discovery index (~50-100 tokens per skill)
  getDiscoveryIndex(): readonly SkillDiscoveryEntry[] {
    return [...this.#skills.values()].map((skill) => ({
      name: skill.name,
      description: skill.description,
      digestSha256: skill.digestSha256,
      estimatedIndexTokens: Math.ceil((skill.name.length + skill.description.length) / 4),
    }));
  }

  // Tier 2: Progressive activation with collision control & policy-filtered tools
  activateSkill(input: {
    readonly runId: string;
    readonly skillName: string;
    readonly policyAllowedTools?: readonly string[];
  }): Result<
    {
      readonly name: string;
      readonly body: string;
      readonly approvedTools: readonly string[];
      readonly exceedsRecommendedBudget: boolean;
    },
    AgentPlatformError
  > {
    const skill = this.#skills.get(input.skillName);
    if (skill === undefined) {
      return err(createAgentError("NOT_FOUND", `Skill "${input.skillName}" is not registered.`));
    }
    const active = this.#activeSkillsByRun.get(input.runId) ?? [];
    if (!active.includes(skill.name)) {
      if (active.length >= this.#maxActiveSkillsPerRun) {
        return err(
          createAgentError(
            "POLICY_DENIED",
            `Run "${input.runId}" exceeded maxActiveSkillsPerRun (${this.#maxActiveSkillsPerRun}). Evict completed skills before activating "${skill.name}".`,
          ),
        );
      }
      active.push(skill.name);
      this.#activeSkillsByRun.set(input.runId, active);
    }

    const approvedTools =
      input.policyAllowedTools === undefined
        ? [...skill.allowedTools]
        : skill.allowedTools.filter((tool) => input.policyAllowedTools?.includes(tool) === true);

    return ok({
      name: skill.name,
      body: skill.body,
      approvedTools,
      exceedsRecommendedBudget:
        skill.estimatedBodyTokens > SkillPackageParser.MAX_RECOMMENDED_BODY_TOKENS,
    });
  }

  // Tier 3: On-demand reference/asset reading
  loadResource(
    skillName: string,
    kind: "references" | "assets",
    relativePath: string,
  ): Result<string, AgentPlatformError> {
    const skill = this.#skills.get(skillName);
    if (skill === undefined) {
      return err(createAgentError("NOT_FOUND", `Skill "${skillName}" is not registered.`));
    }
    const bucket = kind === "references" ? skill.references : skill.assets;
    const content = bucket[relativePath];
    if (content === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Skill resource "${kind}/${relativePath}" not found.`),
      );
    }
    return ok(content);
  }

  // Tier 3: Execute script inside isolated microVM without exposing source to model context
  executeSkillScript(input: {
    readonly runId: string;
    readonly tenantId: string;
    readonly skillName: string;
    readonly scriptPath: string;
    readonly sandboxId: string;
    readonly args?: Readonly<Record<string, unknown>>;
  }): Result<
    {
      readonly exitCode: number;
      readonly stdout: string;
      readonly sourceInjectedIntoContext: false;
    },
    AgentPlatformError
  > {
    if (this.#sandboxManager === undefined) {
      return err(
        createAgentError(
          "SANDBOX_VIOLATION",
          "Skill script execution requires an isolated SandboxManager.",
        ),
      );
    }
    const skill = this.#skills.get(input.skillName);
    if (skill === undefined) {
      return err(createAgentError("NOT_FOUND", `Skill "${input.skillName}" is not registered.`));
    }
    const scriptSource = skill.scripts[input.scriptPath];
    if (scriptSource === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Skill script "scripts/${input.scriptPath}" not found.`),
      );
    }
    const execRes = this.#sandboxManager.executeCommand({
      sandboxId: input.sandboxId,
      command: `run-skill-script:${input.skillName}/${input.scriptPath}`,
      ...(input.args !== undefined ? { args: input.args } : {}),
    });
    if (!execRes.ok) {
      return err(execRes.error);
    }
    return ok({
      exitCode: execRes.value.exitCode,
      stdout: execRes.value.stdout,
      sourceInjectedIntoContext: false,
    });
  }

  evictSkill(runId: string, skillName: string): boolean {
    const active = this.#activeSkillsByRun.get(runId);
    if (active === undefined) {
      return false;
    }
    const next = active.filter((name) => name !== skillName);
    this.#activeSkillsByRun.set(runId, next);
    return next.length !== active.length;
  }

  getActiveSkills(runId: string): readonly string[] {
    return [...(this.#activeSkillsByRun.get(runId) ?? [])];
  }
}
