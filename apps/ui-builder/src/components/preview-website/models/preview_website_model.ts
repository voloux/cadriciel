import { BaseModel } from "@voloux/ui/core";

import type { SemanticTone } from "@voloux/ui/tokens";

import type { PreviewDrawerState } from "../types/preview_drawer_state.ts";
import type { PreviewWebsiteState } from "../types/preview_website_state.ts";

export class PreviewWebsiteModel extends BaseModel<PreviewWebsiteState> {
  #toastCounter = 0;

  constructor() {
    super({
      showBanner: true,
      commandOpen: false,
      headerSearch: "",
      activeBottomTab: "overview",
      drawerState: null,
      lightboxOpen: false,
      toasts: [],
    });
  }

  setShowBanner(showBanner: boolean): void {
    this.updateState((prev) => (prev.showBanner === showBanner ? prev : { ...prev, showBanner }));
  }

  setCommandOpen(commandOpen: boolean): void {
    this.updateState((prev) =>
      prev.commandOpen === commandOpen ? prev : { ...prev, commandOpen },
    );
  }

  toggleCommandOpen(): void {
    this.updateState((prev) => ({ ...prev, commandOpen: !prev.commandOpen }));
  }

  setHeaderSearch(headerSearch: string): void {
    this.updateState((prev) =>
      prev.headerSearch === headerSearch ? prev : { ...prev, headerSearch },
    );
  }

  setActiveBottomTab(activeBottomTab: string): void {
    this.updateState((prev) =>
      prev.activeBottomTab === activeBottomTab ? prev : { ...prev, activeBottomTab },
    );
  }

  setDrawerState(drawerState: PreviewDrawerState | null): void {
    this.updateState((prev) =>
      prev.drawerState === drawerState ? prev : { ...prev, drawerState },
    );
  }

  setLightboxOpen(lightboxOpen: boolean): void {
    this.updateState((prev) =>
      prev.lightboxOpen === lightboxOpen ? prev : { ...prev, lightboxOpen },
    );
  }

  pushToast(title: string, description: string | undefined, tone: SemanticTone): void {
    this.#toastCounter += 1;
    const id = `toast-${this.#toastCounter}`;
    this.updateState((prev) => ({
      ...prev,
      toasts: [...prev.toasts.slice(-2), { id, title, description, tone }],
    }));
  }

  dismissToast(id: string): void {
    this.updateState((prev) => ({ ...prev, toasts: prev.toasts.filter((item) => item.id !== id) }));
  }
}
