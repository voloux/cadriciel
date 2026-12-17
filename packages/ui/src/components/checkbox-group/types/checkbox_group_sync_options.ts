import type { CheckboxGroupOptionDescriptor } from "./checkbox_group_option_descriptor.js";

export interface CheckboxGroupSyncOptions {
  readonly options: readonly CheckboxGroupOptionDescriptor[];
  readonly controlled: boolean;
  readonly value?: readonly string[] | undefined;
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly onChange?: ((values: readonly string[]) => void) | undefined;
}
