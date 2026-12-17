import type { TabItemDescriptor } from "./tab_item_descriptor.js";

export interface TabsModelOptions {
  readonly items: readonly TabItemDescriptor[];
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
}
