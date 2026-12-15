export interface TooltipGroupMachine {
  readonly getActiveId: () => string | null;
  readonly getState: () => "idle" | "warming" | "open" | "cooldown";
  readonly enter: (
    id: string,
    timestampMs: number,
  ) => {
    readonly activeId: string | null;
    readonly openImmediately: boolean;
    readonly delayMs: number;
  };
  readonly commitOpen: (id: string, timestampMs: number) => string | null;
  readonly leave: (id: string, timestampMs: number) => void;
  readonly tick: (timestampMs: number) => "idle" | "warming" | "open" | "cooldown";
}
