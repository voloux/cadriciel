import type { KeyValueItem } from "./key_value_item.js";

export interface KeyValueRowProps {
  readonly item: KeyValueItem;
  readonly showDivider: boolean;
  readonly onCopy?: ((key: string, value: string) => void) | undefined;
  readonly testIdPrefix?: string | undefined;
}
