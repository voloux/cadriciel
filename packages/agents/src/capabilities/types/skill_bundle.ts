export interface SkillBundle {
  readonly name: string;
  readonly description: string;
  readonly compatibility?: string;
  readonly metadata?: Readonly<Record<string, string>>;
  readonly allowedTools: readonly string[];
  readonly body: string;
  readonly estimatedBodyTokens: number;
  readonly digestSha256: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly references: Readonly<Record<string, string>>;
  readonly assets: Readonly<Record<string, string>>;
}
