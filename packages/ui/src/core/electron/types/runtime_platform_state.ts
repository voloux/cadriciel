import type { ElectronWindowInsets } from "./electron_window_insets.js";
import type { RuntimePlatformKind } from "./runtime_platform_kind.js";

export interface RuntimePlatformState {
  readonly platformKind: RuntimePlatformKind;
  readonly osFamily: "macos" | "windows" | "linux" | "ios" | "android" | "unknown";
  readonly isApplePlatform: boolean;
  readonly isWindowFocused: boolean;
  readonly titleBarInsets: ElectronWindowInsets;
  readonly styleNonce: string | undefined;
}
