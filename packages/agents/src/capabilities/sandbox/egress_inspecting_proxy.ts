import { createAgentError, err, ok } from "../../contracts/index.js";
import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";

export class EgressInspectingProxy {
  static readonly PRIVATE_OR_METADATA_HOSTS: readonly RegExp[] = [
    /^localhost$/i,
    /^127(?:\.\d{1,3}){3}$/,
    /^10(?:\.\d{1,3}){3}$/,
    /^192\.168(?:\.\d{1,3}){2}$/,
    /^172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2}$/,
    /^169\.254(?:\.\d{1,3}){2}$/,
    /^0\.0\.0\.0$/,
    /^\[?::1\]?$/,
    /^\[?fe80:/i,
    /^\[?fd[0-9a-f]{2}:/i,
    /^metadata\.google\.internal$/i,
  ];

  readonly #guardrails: ContentGuardrailPipeline;
  readonly #blockedPackets: Array<{
    readonly sandboxId: string;
    readonly url: string;
    readonly reason: string;
  }> = [];

  constructor(guardrails: ContentGuardrailPipeline = new ContentGuardrailPipeline()) {
    this.#guardrails = guardrails;
  }

  inspectAndAuthorize(input: {
    readonly sandboxId: string;
    readonly url: string;
    readonly method: string;
    readonly body?: string;
    readonly defaultPolicy: "deny-all" | "allow-all";
    readonly allowedDomains: readonly string[];
    readonly requireTls?: boolean;
  }): Result<{ readonly sanitizedBody?: string; readonly hostname: string }, AgentPlatformError> {
    let parsed: URL;
    try {
      parsed = new URL(input.url);
    } catch {
      return this.#deny(input.sandboxId, input.url, "Malformed egress URL.");
    }

    const requireTls = input.requireTls ?? true;
    if (requireTls && parsed.protocol !== "https:") {
      return this.#deny(
        input.sandboxId,
        input.url,
        `Insecure protocol "${parsed.protocol}" blocked by TLS egress policy.`,
      );
    }

    const hostname = parsed.hostname.toLowerCase();
    for (const pattern of EgressInspectingProxy.PRIVATE_OR_METADATA_HOSTS) {
      if (pattern.test(hostname)) {
        return this.#deny(
          input.sandboxId,
          input.url,
          `SSRF defense blocked private, loopback, or cloud metadata host "${hostname}".`,
        );
      }
    }

    if (input.defaultPolicy === "deny-all") {
      const allowed = input.allowedDomains.some((domain) => {
        const norm = domain.toLowerCase();
        return hostname === norm || hostname.endsWith(`.${norm}`);
      });
      if (!allowed) {
        return this.#deny(
          input.sandboxId,
          input.url,
          `Domain "${hostname}" is not in the sandbox egress allowlist.`,
        );
      }
    }

    if (input.body !== undefined && input.body.length > 0) {
      const dlpScan = this.#guardrails.scanText(input.body, {
        detectSecrets: true,
        redactPii: true,
        detectPromptInjection: false,
      });
      if (dlpScan.findings.some((finding) => finding.kind === "secret")) {
        return this.#deny(
          input.sandboxId,
          input.url,
          "Outbound DLP proxy blocked credential/secret exfiltration attempt.",
        );
      }
      return ok({ sanitizedBody: dlpScan.sanitizedText, hostname });
    }

    return ok({ hostname });
  }

  getBlockedAttempts(): ReadonlyArray<{
    readonly sandboxId: string;
    readonly url: string;
    readonly reason: string;
  }> {
    return [...this.#blockedPackets];
  }

  #deny(sandboxId: string, url: string, reason: string): Result<never, AgentPlatformError> {
    this.#blockedPackets.push({ sandboxId, url, reason });
    return err(createAgentError("SANDBOX_VIOLATION", reason));
  }
}
