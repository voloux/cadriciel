export type CanonicalContentPart =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "image"; readonly uri: string; readonly mimeType: string }
  | {
      readonly type: "audio";
      readonly uri: string;
      readonly mimeType: string;
      readonly durationMs?: number;
    }
  | {
      readonly type: "video";
      readonly uri: string;
      readonly mimeType: string;
      readonly frameRate?: number;
    }
  | {
      readonly type: "thinking";
      readonly summary: string;
      readonly thinkingSignature?: string;
      readonly providerFamily?: string;
    }
  | {
      readonly type: "tool_call";
      readonly callId: string;
      readonly toolId: string;
      readonly arguments: Readonly<Record<string, unknown>>;
    }
  | {
      readonly type: "tool_result";
      readonly callId: string;
      readonly toolId: string;
      readonly output: unknown;
      readonly isError?: boolean;
    };
