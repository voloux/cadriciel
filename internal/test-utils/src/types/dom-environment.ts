export interface DomEnvironment {
  readonly document: Document;
  readonly window: Window & typeof globalThis;
  readonly dispose: () => void;
}
