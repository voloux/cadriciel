export interface ClientCapabilities {
  readonly supportsAudio: boolean;
  readonly supportsVideo: boolean;
  readonly supportedUiSpecs: ReadonlyArray<"a2ui" | "open-json-ui" | "mcp-apps">;
  readonly supportsMarkdown: boolean;
}
