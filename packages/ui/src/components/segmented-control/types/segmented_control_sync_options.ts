import type { SegmentedControlOptionDescriptor } from "./segmented_control_option_descriptor.js";

export interface SegmentedControlSyncOptions {
  readonly options: readonly SegmentedControlOptionDescriptor[];
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
}
