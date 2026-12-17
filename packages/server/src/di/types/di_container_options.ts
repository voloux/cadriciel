export interface DiContainerOptions {
  readonly duplicateRegistrationPolicy?: "overwrite" | "error" | undefined;
  readonly disallowSingletonTransientCapture?: boolean | undefined;
  readonly enforceDeclaredDependencies?: boolean | undefined;
  readonly requireFrozenForResolve?: boolean | undefined;
  readonly disposalTimeoutMs?: number | undefined;
  readonly onDisposeError?: ((tokenName: string, error: unknown) => void) | undefined;
}
