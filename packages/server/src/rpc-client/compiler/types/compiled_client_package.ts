export interface CompiledClientPackage {
  readonly packageName: string;
  readonly version: string;
  readonly files: Readonly<Record<string, string>>;
  readonly exportedDtoNames: readonly string[];
  readonly zeroNodeAuditPassed: boolean;
}
