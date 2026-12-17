# Voloux Security Policy and Disclosure Protocol

Voloux enforces defense-in-depth across its package supply chain, build pipeline, and runtime libraries. This policy defines supported release series, private vulnerability disclosure procedures, response timelines, and enforced security boundaries across all `@voloux/*` packages.

| Field            | Value                                               |
| ---------------- | --------------------------------------------------- |
| Policy Version   | `1.0`                                               |
| Scope            | All `@voloux/*` packages and monorepo build tooling |
| Supported Series | `0.1.x` across all four publishable packages        |
| Normative Scope  | RFC 2119 (`MUST`, `MUST NOT`, `SHOULD`, `MAY`)      |

_Source: root workspace manifests and `packages/*/package.json`._

## 1. Supported Versions

Security patches apply to the active release series listed below. Private workbench applications (`@voloux/storybook` and `@voloux/ui-builder`) and internal utilities (`@voloux/test-utils` and `@voloux/rn-types`) track the `main` branch directly.

| Package           | Supported Series | Support Status | Runtime Security Scope                                           |
| ----------------- | ---------------- | -------------- | ---------------------------------------------------------------- |
| `@voloux/ui`      | `0.1.x`          | Supported      | XSS sanitization, Shadow DOM isolation, Electron CSP and sandbox |
| `@voloux/server`  | `0.1.x`          | Supported      | Post-quantum TLS/KMS, envelope encryption, tenant RLS, audit log |
| `@voloux/agents`  | `0.1.x`          | Supported      | OWASP ASI01–ASI10, NHI dual-subject tokens, sandbox, EU AI Act   |
| `@voloux/quality` | `0.1.x`          | Supported      | Static AST enforcement, runtime-global isolation, pinned tools   |

_Source: `packages/{ui,server,agents,quality}/package.json`._

## 2. Vulnerability Reporting and Response Protocol

Reporters MUST NOT disclose unpatched vulnerabilities in public GitHub issues, pull requests, or discussion forums. Submit security reports privately through GitHub Security Advisories on the Voloux repository or through the designated private maintainer security channel.

### Required Report Information

Include the following details so maintainers can reproduce and assess severity without delay:

- **Affected package and version:** Exact `@voloux/*` package name, subpath export, semantic version, or commit SHA.
- **Environment details:** Node.js version, target platform (Web, React Native, Electron, or Node.js server), and relevant configuration flags.
- **Minimal reproduction:** Deterministic steps, test case, or proof-of-concept payload demonstrating the security boundary bypass.
- **Impact assessment:** Affected security property (confidentiality, integrity, availability, tenant isolation, or privilege escalation).

### Target Response Timelines

Maintainers track every private advisory against fixed triage and remediation targets:

| Milestone                   | Target SLA         | Action                                                                         |
| --------------------------- | ------------------ | ------------------------------------------------------------------------------ |
| Initial acknowledgment      | Within 48 hours    | Confirm receipt and assign a security triage owner                             |
| Severity and scope triage   | Within 5 days      | Validate reproduction, classify impact, and identify affected packages         |
| Remediation and release     | Coordinated        | Develop fix, add regression tests, and publish patched package versions        |
| Public advisory publication | Post-patch release | Publish coordinated advisory crediting the reporter unless anonymity requested |

_Source: Voloux security governance baseline._

## 3. Supply-Chain Hardening Controls

The monorepo enforces automated dependency and release controls at both install time and CI publish time.

| Control Surface       | Enforced Setting                                                       | Security Guarantee                                                                         |
| --------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Release age cooldown  | `minimumReleaseAge: 1440` (`pnpm-workspace.yaml`)                      | Blocks external packages published fewer than 24 hours earlier                             |
| Subdependency origin  | `blockExoticSubdeps: true` (`pnpm-workspace.yaml`)                     | Rejects non-registry git, tarball, and HTTP transitive dependencies                        |
| Install script policy | `strictDepBuilds: true`, `allowBuilds: { esbuild: true }`              | Blocks arbitrary post-install script execution outside the allowlisted binary              |
| Provenance floor      | `trustPolicy: no-downgrade` (`pnpm-workspace.yaml`)                    | Rejects dependency updates that downgrade package trust or provenance                      |
| Runtime dependencies  | Zero third-party `dependencies` in runtime packages                    | Eliminates transitive runtime CVEs across `@voloux/ui`, `@voloux/server`, `@voloux/agents` |
| CI permissions        | `permissions: { contents: read }` (`.github/workflows/ci-publish.yml`) | Restricts GitHub Actions token privileges to read-only repository contents                 |
| Publish credential    | Ephemeral `umask 077` `.npmrc` removed via `trap` on exit              | Prevents npm token persistence on CI runner disks or log streams                           |

_Source: `pnpm-workspace.yaml`, `.github/workflows/ci-publish.yml`, and `packages/*/package.json`._

## 4. Package-Level Security Boundaries

Each publishable package enforces domain-specific runtime and static security invariants:

- **`@voloux/server`:** Enforces hybrid post-quantum TLS 1.3 (`X25519MLKEM768`, `SecP256r1MLKEM768`), envelope encryption (`ML-KEM-768` and AES-256-GCM), HMAC blind indexes, and RFC 9964 tokens. It also enforces tenant scoping across Layer 5 repositories, schema-driven PII/secret log redaction, and a hash-chained audit ledger. Production secrets MUST originate from cloud KMS or HSM references via `secretRef(...)` rather than static files.
- **`@voloux/agents`:** Enforces OWASP Agentic Top 10 (`ASI01`–`ASI10`) mitigations, managed non-human identity dual-subject tokens (`SecretBroker` and `NhiIdentityService`), out-of-band `PolicyEngine` evaluation, and pre-context RAG ACL filtering. It also provides MCP tool rug-pull quarantine, isolated microVM/browser sandboxes, kill-switch termination, and EU AI Act Article 12 and Article 50 controls.
- **`@voloux/ui`:** Blocks `javascript:` and untrusted `data:` URI schemes through `UrlSanitizer` and renders match highlights and rich labels via structured React/DOM nodes without `innerHTML`. It resolves Shadow DOM and iframe boundaries through `event.composedPath()` and operates under Electron's strict defaults (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) with CSP `styleNonce` support.
- **`@voloux/quality`:** Enforces compile-time runtime boundary isolation (blocking browser globals in Node.js packages and `node:*` imports in web or native packages) and unidirectional MVC dependency rules across every build.
