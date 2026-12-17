export interface HarnessElementNode {
  readonly tagName: string;
  readonly textContent: string | null;
  readonly getAttribute: (name: string) => string | null;
  readonly querySelector: (selector: string) => HarnessElementNode | null;
  readonly querySelectorAll: (
    selector: string,
  ) => ArrayLike<HarnessElementNode> & Iterable<HarnessElementNode>;
  readonly click: () => void;
  readonly focus: () => void;
  readonly dispatchEvent: (event: unknown) => boolean;
}
