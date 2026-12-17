import type { RadioGroupOptionDescriptor } from "./radio_group_option_descriptor.js";

export interface RadioGroupSyncOptions {
  readonly options: readonly RadioGroupOptionDescriptor[];
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
}
