export interface IdGeneratorPort {
  readonly nextId: (prefix?: string) => string;
}
