export interface ImmutableArtifact {
  readonly kind: "agent-spec" | "prompt" | "skill" | "policy" | "procedure";
  readonly name: string;
  readonly version: string;
  readonly digestSha256: string;
  readonly ref: string;
  readonly content: string;
  readonly createdAtIso: string;
}
