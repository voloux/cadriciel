import { BaseModel, DisclosureController } from "@voloux/ui/core";

import { collectInitialSidebarOpenIds } from "../utils/collect_initial_sidebar_open_ids.js";

import type { SidebarModelOptions } from "../types/sidebar_model_options.js";
import type { SidebarState } from "../types/sidebar_state.js";

export class SidebarModel extends BaseModel<SidebarState> {
  #isControlledCollapsed: boolean;
  #controlledCollapsed: boolean | undefined;
  #uncontrolledCollapsed: boolean;

  constructor(options: SidebarModelOptions) {
    const isControlledCollapsed = options.collapsed !== undefined;
    const uncontrolledCollapsed = options.defaultCollapsed === true;
    const collapsed = isControlledCollapsed ? options.collapsed : uncontrolledCollapsed;
    super({
      collapsed,
      openIds: collectInitialSidebarOpenIds(options.sections),
      customWidth: null,
    });
    this.#isControlledCollapsed = isControlledCollapsed;
    this.#controlledCollapsed = options.collapsed;
    this.#uncontrolledCollapsed = uncontrolledCollapsed;
  }

  syncOptions(options: SidebarModelOptions): void {
    this.#isControlledCollapsed = options.collapsed !== undefined;
    this.#controlledCollapsed = options.collapsed;
    const collapsed = this.#isControlledCollapsed
      ? this.#controlledCollapsed === true
      : this.#uncontrolledCollapsed;
    if (this.getState().collapsed === collapsed) {
      return;
    }
    this.syncStateSilent((prev) => ({ ...prev, collapsed }));
  }

  toggleGroup(groupKey: string): void {
    this.updateState((prev) => {
      const disclosure = new DisclosureController({
        mode: "multiple",
        collapsible: true,
        initialOpenIds: prev.openIds,
      });
      const openIds = disclosure.toggle(groupKey);
      return { ...prev, openIds };
    });
  }

  setCollapsed(nextCollapsed: boolean): boolean {
    if (nextCollapsed === this.getState().collapsed) {
      return false;
    }
    if (!this.#isControlledCollapsed) {
      this.#uncontrolledCollapsed = nextCollapsed;
    }
    const resolved = this.#isControlledCollapsed
      ? this.#controlledCollapsed === true
      : this.#uncontrolledCollapsed;
    this.updateState((prev) =>
      prev.collapsed === resolved ? prev : { ...prev, collapsed: resolved },
    );
    return true;
  }

  setCustomWidth(customWidth: number | null): void {
    this.updateState((prev) =>
      prev.customWidth === customWidth ? prev : { ...prev, customWidth },
    );
  }
}
