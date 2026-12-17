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
      regex:
        /(?:from\s+|require\s*\(\s*|import\s*\(\s*)["'](?:assert|async_hooks|buffer|child_process|cluster|crypto|dgram|dns|events|fs|http|http2|https|module|net|os|path|perf_hooks|process|readline|stream|tls|url|util|v8|vm|worker_threads|zlib)(?:\/[^"']*)?["']/,
      reason: "Bare Node.js built-in module import is forbidden in RPC client.",
    },
    {
      regex: /\brequire\s*\(/,
      reason: "CommonJS require() is forbidden in universal ESM RPC client.",
    },
    {
      regex: /\bprocess\.(?:env|versions|exit|cwd|nextTick)\b/,
      reason: "Node process global is forbidden in universal RPC client.",
    },
    {
      regex: /\bBuffer\.(?:from|alloc|allocUnsafe|concat|byteLength)\b/,
      reason: "Node Buffer global is forbidden in universal RPC client.",
    },
    {
      regex: /\b(?:__dirname|__filename)\b/,
      reason: "Node __dirname/__filename globals are forbidden in universal RPC client.",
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

  static audit(
    files: Readonly<Record<string, string>>,
    options?: { readonly excludeTestFiles?: boolean | undefined },
  ): {
    readonly passed: boolean;
    readonly violations: ReadonlyArray<{
      readonly file: string;
      readonly line: number;
      readonly reason: string;
    }>;
  } {
    const excludeTestFiles = options?.excludeTestFiles ?? true;
    const violations: Array<{
      readonly file: string;
      readonly line: number;
      readonly reason: string;
    }> = [];
    for (const [file, content] of Object.entries(files)) {
      const normalized = file.replaceAll("\\", "/");
      if (normalized.endsWith("package.json")) {
        continue;
      }
      if (
        excludeTestFiles &&
        (/(?:^|\/)(?:tests|__tests__)\//.test(normalized) ||
          /\.(?:test|spec)\.tsx?$/.test(normalized))
      ) {
        continue;
      }
      const stripped = ZeroNodeBundleAuditor.#stripCommentsPreservingLines(content);
      for (const check of ZeroNodeBundleAuditor.#FORBIDDEN_PATTERNS) {
        const match = check.regex.exec(stripped);
        if (match !== null) {
          const line = stripped.slice(0, match.index).split("\n").length;
          violations.push({ file: normalized, line, reason: check.reason });
        }
      }
    }
    return { passed: violations.length === 0, violations };
  }

  static #stripCommentsPreservingLines(source: string): string {
    return source
      .replaceAll(/\/\*[\s\S]*?\*\//g, (block) => block.replaceAll(/[^\n]/g, " "))
      .replaceAll(/(^|[^:\\])\/\/[^\n]*/g, (_full, prefix: string) => prefix);
  }
}
