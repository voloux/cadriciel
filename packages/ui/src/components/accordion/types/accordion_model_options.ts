import type { AccordionItemDescriptor } from "./accordion_item_descriptor.js";

export interface AccordionModelOptions {
  readonly items: readonly AccordionItemDescriptor[];
  readonly multiple?: boolean | undefined;
  readonly collapsible?: boolean | undefined;
  readonly defaultOpenIds?: readonly string[] | undefined;
  readonly openIds?: readonly string[] | undefined;
}
