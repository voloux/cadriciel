import { createAgentError, err, ok } from "../../contracts/index.js";

import type { AgentPlatformError, Result } from "../../contracts/index.js";
import type { GenerativeUiSpec } from "../types/generative_ui_spec.js";

export class GenerativeUiValidator {
  static readonly ALLOWED_FORMATS: ReadonlySet<string> = new Set([
    "a2ui",
    "open-json-ui",
    "mcp-apps",
  ]);

  static readonly ALLOWED_COMPONENTS: ReadonlySet<string> = new Set([
    "Card",
    "Stack",
    "Grid",
    "Text",
    "Metric",
    "Table",
    "Chart",
    "Form",
    "Button",
    "ApprovalPanel",
    "Badge",
    "CodeBlock",
    "Timeline",
  ]);

  static readonly FORBIDDEN_EXECUTABLE_PATTERN =
    /<\s*(?:script|iframe|object|embed|svg)\b|javascript:|data:text\/html|\bon[a-z]+\s*=|\beval\s*\(|\bnew\s+Function\b/i;

  static validate(spec: GenerativeUiSpec): Result<GenerativeUiSpec, AgentPlatformError> {
    if (!GenerativeUiValidator.ALLOWED_FORMATS.has(spec.format)) {
      return err(
        createAgentError("VALIDATION_ERROR", `Unsupported generative UI format "${spec.format}".`),
      );
    }
    if (!GenerativeUiValidator.ALLOWED_COMPONENTS.has(spec.root.component)) {
      return err(
        createAgentError(
          "POLICY_DENIED",
          `Component "${spec.root.component}" is not in the declarative UI allowlist.`,
        ),
      );
    }
    const serialized = JSON.stringify(spec);
    if (GenerativeUiValidator.FORBIDDEN_EXECUTABLE_PATTERN.test(serialized)) {
      return err(
        createAgentError(
          "POLICY_DENIED",
          "Executable HTML, script tags, or inline JS handlers are forbidden in declarative generative UI specs.",
        ),
      );
    }
    if (spec.root.children !== undefined) {
      for (const child of spec.root.children) {
        const comp = child["component"];
        if (typeof comp === "string" && !GenerativeUiValidator.ALLOWED_COMPONENTS.has(comp)) {
          return err(
            createAgentError(
              "POLICY_DENIED",
              `Child component "${comp}" is not in the declarative UI allowlist.`,
            ),
          );
        }
      }
    }
    return ok(spec);
  }
}
