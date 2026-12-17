import { BaseController } from "@voloux/ui/core";

import { configControlCatalog } from "../../../builder-config/index.ts";
import { sidebarTabs } from "../constants/sidebar_tabs.ts";
import { ConfigSidebarModel } from "../models/config_sidebar_model.ts";

import type {
  BuilderConfigController,
  BuilderControlTab,
  ConfigControlDefinition,
} from "../../../builder-config/index.ts";
import type { ConfigSidebarControlGroup } from "../types/config_sidebar_control_group.ts";
import type { ConfigSidebarState } from "../types/config_sidebar_state.ts";

export class ConfigSidebarController extends BaseController<
  ConfigSidebarState,
  ConfigSidebarModel
> {
  constructor(model: ConfigSidebarModel = new ConfigSidebarModel()) {
    super(model);
  }

  static groupControls(
    items: readonly ConfigControlDefinition[],
  ): readonly ConfigSidebarControlGroup[] {
    const order: string[] = [];
    const buckets = new Map<string, ConfigControlDefinition[]>();
    for (const item of items) {
      const existing = buckets.get(item.group);
      if (existing !== undefined) {
        existing.push(item);
      } else {
        order.push(item.group);
        buckets.set(item.group, [item]);
      }
    }
    return order.map((group) => ({ group, items: buckets.get(group) ?? [] }));
  }

  static resolveVisibleGroups(
    activeTab: BuilderControlTab,
    normalizedQuery: string,
  ): readonly ConfigSidebarControlGroup[] {
    if (normalizedQuery.length > 0) {
      const matched = configControlCatalog.filter((item) => {
        const haystack = [item.label, item.group, item.path, ...(item.keywords ?? [])]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      });
      return ConfigSidebarController.groupControls(matched);
    }
    if (activeTab === "json-audit") {
      return [];
    }
    return ConfigSidebarController.groupControls(
      configControlCatalog.filter((item) => item.tab === activeTab),
    );
  }

  static resolveNextTabIndex(currentIndex: number, key: string): number | undefined {
    if (key === "ArrowRight") {
      return (currentIndex + 1) % sidebarTabs.length;
    }
    if (key === "ArrowLeft") {
      return (currentIndex - 1 + sidebarTabs.length) % sidebarTabs.length;
    }
    if (key === "Home") {
      return 0;
    }
    if (key === "End") {
      return sidebarTabs.length - 1;
    }
    return undefined;
  }

  selectTab(tab: BuilderControlTab): void {
    this.model.selectTabAndClearSearch(tab);
  }

  setSearchQuery(query: string): void {
    this.model.setSearchQuery(query);
  }

  setIsDraggingFile(dragging: boolean): void {
    this.model.setIsDraggingFile(dragging);
  }

  importFile(file: File, configController: BuilderConfigController): void {
    const readAndApply = async (): Promise<void> => {
      const text = await file.text();
      const ok = configController.importJsonString(text, file.name);
      if (!ok) {
        this.model.setActiveTab("json-audit");
      }
    };
    void readAndApply();
  }

  downloadJson(
    mode: "clean" | "full",
    configController: BuilderConfigController,
    preset: string,
  ): void {
    const jsonText = configController.buildExportJson(mode);
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download =
      mode === "full" ? `voloux-${preset}.full.config.json` : `voloux-${preset}.config.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  startResizeDrag(
    startX: number,
    startWidth: number,
    onResizeWidth: (nextWidth: number) => void,
  ): void {
    const handleMove = (moveEvent: globalThis.PointerEvent): void => {
      const delta = moveEvent.clientX - startX;
      onResizeWidth(Math.max(300, Math.min(540, startWidth + delta)));
    };
    const handleUp = (): void => {
      globalThis.removeEventListener("pointermove", handleMove);
      globalThis.removeEventListener("pointerup", handleUp);
    };
    globalThis.addEventListener("pointermove", handleMove);
    globalThis.addEventListener("pointerup", handleUp);
  }
}
