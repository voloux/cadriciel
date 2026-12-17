export interface CompiledClientPackage {
  readonly packageName: string;
  readonly version: string;
  readonly files: Readonly<Record<string, string>>;
  readonly exportedDtoNames: readonly string[];
  readonly zeroNodeAuditPassed: boolean;
  readonly zeroNodeViolations: ReadonlyArray<{
    readonly file: string;
    readonly line: number;
    readonly reason: string;
  }>;
}
