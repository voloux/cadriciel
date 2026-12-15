export interface DisclosureMachine {
  readonly getOpenIds: () => readonly string[];
  readonly isOpen: (id: string) => boolean;
  readonly open: (id: string) => readonly string[];
  readonly close: (id: string) => readonly string[];
  readonly toggle: (id: string) => readonly string[];
  readonly closeAll: () => readonly string[];
  readonly getDepth: (id: string) => number;
  readonly getRecessionScale: (id: string) => number;
}
