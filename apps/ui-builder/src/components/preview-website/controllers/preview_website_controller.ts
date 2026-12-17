import { BaseController } from "@voloux/ui/core";

import { PreviewWebsiteModel } from "../models/preview_website_model.ts";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { BuilderBackdropMode } from "../../../builder-config/index.ts";
import type { PreviewWebsiteState } from "../types/preview_website_state.ts";

export class PreviewWebsiteController extends BaseController<
  PreviewWebsiteState,
  PreviewWebsiteModel
> {
  constructor(model: PreviewWebsiteModel = new PreviewWebsiteModel()) {
    super(model);
  }

  static resolveEffectiveBackdrop(
    backdropMode: BuilderBackdropMode,
    resolvedConfig: ResolvedVolouxConfig,
  ): "canvas" | "ambient-mesh" {
    if (backdropMode === "auto") {
      const isTranslucent =
        resolvedConfig.preset === "liquid-glass" ||
        resolvedConfig.preset === "frosted-acrylic" ||
        resolvedConfig.surface.material === "liquid-glass" ||
        resolvedConfig.surface.material === "frosted";
      return isTranslucent ? "ambient-mesh" : "canvas";
    }
    return backdropMode;
  }

  protected override onMount(): void {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        this.model.toggleCommandOpen();
      }
    };
    globalThis.addEventListener("keydown", handleKeyDown);
    this.registerDisposable(() => {
      globalThis.removeEventListener("keydown", handleKeyDown);
    });
  }

  setShowBanner(show: boolean): void {
    this.model.setShowBanner(show);
  }

  setCommandOpen(open: boolean): void {
    this.model.setCommandOpen(open);
  }

  setHeaderSearch(value: string): void {
    this.model.setHeaderSearch(value);
  }

  triggerToast(title: string, description?: string, tone: SemanticTone = "brand"): void {
    this.model.pushToast(title, description, tone);
  }

  dismissToast(id: string): void {
    this.model.dismissToast(id);
  }

  inspectItem(title: string, details: string): void {
    this.model.setDrawerState({ title, details });
  }

  closeDrawer(): void {
    this.model.setDrawerState(null);
  }

  acknowledgeDrawer(): void {
    this.model.setDrawerState(null);
    this.model.pushToast("Inspection Saved", "Recorded audit note.", "success");
  }

  openLightbox(_initialIndex: number): void {
    this.model.setLightboxOpen(true);
  }

  setLightboxOpen(open: boolean): void {
    this.model.setLightboxOpen(open);
  }

  jumpToSection(sectionId: string, container: HTMLDivElement | null): void {
    this.model.setActiveBottomTab(sectionId);
    if (container === null) {
      return;
    }
    const target = container.querySelector<HTMLElement>(`#${sectionId}`);
    if (target !== null) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }
}
