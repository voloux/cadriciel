export class ZeroNodeBundleAuditor {
  static readonly #FORBIDDEN_PATTERNS: ReadonlyArray<{
    readonly regex: RegExp;
    readonly reason: string;
  }> = [
    {
      regex: /["']node:[^"']+["']/,
      reason: "Node.js built-in module specifier is forbidden in RPC client.",
    },
    {
      regex: /\bprocess\.env\b/,
      reason: "Node process.env global is forbidden in universal RPC client.",
    },
    {
      regex: /\bBuffer\.from\b/,
      reason: "Node Buffer global is forbidden in universal RPC client.",
    },
    {
      regex: /\/(?:controller|service|internal-service|persistence|database-cache)\b/,
      reason: "Server implementation layer import is forbidden in RPC client.",
    },
    {
      regex: /"(?:encrypted|blindIndexed|pii|secret)"\s*:\s*true/,
      reason: "Server-only security metadata leaked into emitted client package.",
    },
  ];

  static audit(files: Readonly<Record<string, string>>): {
    readonly passed: boolean;
    readonly violations: ReadonlyArray<{ readonly file: string; readonly reason: string }>;
  } {
    const violations: Array<{ readonly file: string; readonly reason: string }> = [];
    for (const [file, content] of Object.entries(files)) {
      if (file.endsWith("package.json")) {
        continue;
      }
      for (const check of ZeroNodeBundleAuditor.#FORBIDDEN_PATTERNS) {
        if (check.regex.test(content)) {
          violations.push({ file, reason: check.reason });
        }
      }
    }
    return { passed: violations.length === 0, violations };
  }
}
