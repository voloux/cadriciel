export interface KeyUpTargetNode {
  readonly addEventListener: (type: "keyup", listener: (event: KeyboardEvent) => void) => void;
  readonly removeEventListener: (type: "keyup", listener: (event: KeyboardEvent) => void) => void;
}
