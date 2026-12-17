export interface IdGeneratorPort {
  readonly nextId: () => string;
}
