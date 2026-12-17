import { BaseModel } from "../../mvc/models/base_model.js";

import type { ElectronAdapter } from "../types/electron_adapter.js";
import type { ElectronWindowInsets } from "../types/electron_window_insets.js";
import type { RuntimePlatformKind } from "../types/runtime_platform_kind.js";
import type { RuntimePlatformState } from "../types/runtime_platform_state.js";

export class RuntimePlatformModel extends BaseModel<RuntimePlatformState> {
  static readonly ZERO_INSETS: ElectronWindowInsets = { top: 0, right: 0, bottom: 0, left: 0 };

  constructor(options?: {
    readonly platformKind?: RuntimePlatformKind | undefined;
    readonly adapter?: ElectronAdapter | null | undefined;
    readonly styleNonce?: string | undefined;
  }) {
    const adapter = options?.adapter ?? RuntimePlatformModel.resolveGlobalAdapter();
    const platformKind = options?.platformKind ?? RuntimePlatformModel.detectPlatformKind(adapter);
    const osFamily = RuntimePlatformModel.detectOsFamily(adapter);
    super({
      platformKind,
      osFamily,
      isApplePlatform: osFamily === "macos" || osFamily === "ios",
      isWindowFocused: adapter?.windowControls?.isFocused?.() ?? true,
      titleBarInsets: adapter?.windowControls?.titleBarInsets ?? RuntimePlatformModel.ZERO_INSETS,
      styleNonce: options?.styleNonce,
    });
  }

  static resolveGlobalAdapter(): ElectronAdapter | null {
    const bridge: unknown = Reflect.get(globalThis, "__VOLOUX_ELECTRON_BRIDGE__");
    if (typeof bridge === "object" && bridge !== null) {
      return bridge;
    }
    const api: unknown = Reflect.get(globalThis, "electronAPI");
    if (typeof api === "object" && api !== null) {
      return api;
    }
    return null;
  }

  static detectPlatformKind(adapter?: ElectronAdapter | null): RuntimePlatformKind {
    if (adapter !== null && adapter !== undefined) {
      return "electron";
    }
    const nav: unknown = Reflect.get(globalThis, "navigator");
    if (typeof nav === "object" && nav !== null) {
      const product: unknown = Reflect.get(nav, "product");
      if (product === "ReactNative") {
        return "native";
      }
      const userAgent: unknown = Reflect.get(nav, "userAgent");
      if (typeof userAgent === "string" && /Electron\//i.test(userAgent)) {
        return "electron";
      }
    }
    return "web";
  }

  static detectOsFamily(
    adapter?: ElectronAdapter | null,
  ): "macos" | "windows" | "linux" | "ios" | "android" | "unknown" {
    const adapterPlatform = adapter?.platform;
    if (typeof adapterPlatform === "string") {
      if (adapterPlatform === "darwin") {
        return "macos";
      }
      if (adapterPlatform === "win32") {
        return "windows";
      }
      if (adapterPlatform === "linux") {
        return "linux";
      }
    }
    const nav: unknown = Reflect.get(globalThis, "navigator");
    if (typeof nav === "object" && nav !== null) {
      const platformVal: unknown = Reflect.get(nav, "platform");
      const uaVal: unknown = Reflect.get(nav, "userAgent");
      let source = "";
      if (typeof platformVal === "string" && platformVal.length > 0) {
        source = platformVal;
      } else if (typeof uaVal === "string") {
        source = uaVal;
      }
      if (/iPhone|iPad|iPod/i.test(source)) {
        return "ios";
      }
      if (/Mac/i.test(source)) {
        return "macos";
      }
      if (/Android/i.test(source)) {
        return "android";
      }
      if (/Win/i.test(source)) {
        return "windows";
      }
      if (/Linux/i.test(source)) {
        return "linux";
      }
    }
    return "unknown";
  }

  setWindowFocused(focused: boolean): void {
    this.updateState((prev) =>
      prev.isWindowFocused === focused ? prev : { ...prev, isWindowFocused: focused },
    );
  }

  setTitleBarInsets(insets: ElectronWindowInsets): void {
    this.updateState((prev) =>
      prev.titleBarInsets.top === insets.top &&
      prev.titleBarInsets.right === insets.right &&
      prev.titleBarInsets.bottom === insets.bottom &&
      prev.titleBarInsets.left === insets.left
        ? prev
        : { ...prev, titleBarInsets: insets },
    );
  }

  syncTitleBarInsets(insets: ElectronWindowInsets): void {
    this.syncStateSilent((prev) =>
      prev.titleBarInsets.top === insets.top &&
      prev.titleBarInsets.right === insets.right &&
      prev.titleBarInsets.bottom === insets.bottom &&
      prev.titleBarInsets.left === insets.left
        ? prev
        : { ...prev, titleBarInsets: insets },
    );
  }

  syncNonce(styleNonce: string | undefined): void {
    this.syncStateSilent((prev) =>
      prev.styleNonce === styleNonce ? prev : { ...prev, styleNonce },
    );
  }
}
