import type { PreviewDrawerState } from "./preview_drawer_state.ts";
import type { PreviewLiveToast } from "./preview_live_toast.ts";

export interface PreviewWebsiteState {
  readonly showBanner: boolean;
  readonly commandOpen: boolean;
  readonly headerSearch: string;
  readonly activeBottomTab: string;
  readonly drawerState: PreviewDrawerState | null;
  readonly lightboxOpen: boolean;
  readonly toasts: readonly PreviewLiveToast[];
}
