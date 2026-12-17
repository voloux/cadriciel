import { GenerativeUiValidator } from "./generative_ui_validator.js";

import type { ClientCapabilities } from "../types/client_capabilities.js";
import type { GenerativeUiSpec } from "../types/generative_ui_spec.js";

export class ClientCapabilityNegotiator {
  static negotiateUiPayload(
    spec: GenerativeUiSpec,
    capabilities: ClientCapabilities,
  ):
    | {
        readonly mode: "declarative";
        readonly format: GenerativeUiSpec["format"];
        readonly spec: GenerativeUiSpec;
      }
    | { readonly mode: "markdown-fallback"; readonly markdown: string } {
    const validated = GenerativeUiValidator.validate(spec);
    if (!validated.ok) {
      return { mode: "markdown-fallback", markdown: `**UI Fallback:** ${validated.error.message}` };
    }
    if (capabilities.supportedUiSpecs.includes(spec.format)) {
      return { mode: "declarative", format: spec.format, spec: validated.value };
    }
    const title =
      typeof spec.root.props?.["title"] === "string"
        ? spec.root.props["title"]
        : spec.root.component;
    const summary =
      typeof spec.root.props?.["summary"] === "string"
        ? spec.root.props["summary"]
        : JSON.stringify(spec.root.props ?? {});
    return { mode: "markdown-fallback", markdown: `### ${title}\n\n${summary}` };
  }

  static negotiateVoiceMode(
    requested: "cascaded" | "native-speech-to-speech",
    capabilities: ClientCapabilities,
  ): "cascaded" | "native-speech-to-speech" | "text-fallback" {
    if (!capabilities.supportsAudio) {
      return "text-fallback";
    }
    return requested;
  }
}
