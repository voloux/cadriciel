import { DevDiagnosticsController } from "../../diagnostics/controllers/dev_diagnostics_controller.js";
import { UrlSanitizer } from "../../formatting/utils/url_sanitizer.js";
import { BaseController } from "../../mvc/controllers/base_controller.js";
import { RuntimePlatformModel } from "../models/runtime_platform_model.js";

import type { ElectronAdapter } from "../types/electron_adapter.js";
import type { ElectronContextMenuItem } from "../types/electron_context_menu_item.js";
import type { ElectronFileDialogOptions } from "../types/electron_file_dialog_options.js";
import type { ElectronSelectedFile } from "../types/electron_selected_file.js";
import type { ElectronWindowInsets } from "../types/electron_window_insets.js";
import type { RuntimePlatformState } from "../types/runtime_platform_state.js";

export class ElectronBridgeController extends BaseController<
  RuntimePlatformState,
  RuntimePlatformModel
> {
  #adapter: ElectronAdapter | null;

  constructor(adapter?: ElectronAdapter | null, styleNonce?: string) {
    const resolvedAdapter = adapter ?? RuntimePlatformModel.resolveGlobalAdapter();
    super(new RuntimePlatformModel({ adapter: resolvedAdapter, styleNonce }));
    this.#adapter = resolvedAdapter;
  }

  syncAdapter(adapter?: ElectronAdapter | null, styleNonce?: string): void {
    this.#adapter = adapter ?? RuntimePlatformModel.resolveGlobalAdapter();
    this.model.syncNonce(styleNonce);
    const insets = this.#adapter?.windowControls?.titleBarInsets;
    if (insets !== undefined) {
      this.model.syncTitleBarInsets(insets);
    }
  }

  getAdapter(): ElectronAdapter | null {
    return this.#adapter;
  }

  isElectronRuntime(): boolean {
    return this.model.getState().platformKind === "electron";
  }

  isApplePlatform(): boolean {
    return this.model.getState().isApplePlatform;
  }

  getTitleBarInsets(): ElectronWindowInsets {
    return this.model.getState().titleBarInsets;
  }

  async openExternal(url: string): Promise<boolean> {
    const safeUrl = UrlSanitizer.sanitizeHref(url);
    if (safeUrl === undefined) {
      DevDiagnosticsController.warnBlockedUrl("ElectronBridgeController", url);
      return false;
    }
    const handler = this.#adapter?.openExternal;
    if (handler !== undefined) {
      await handler(safeUrl);
      return true;
    }
    return false;
  }

  async writeClipboard(text: string): Promise<boolean> {
    const clip = this.#adapter?.clipboard;
    if (clip !== undefined) {
      await clip.writeText(text);
      return true;
    }
    const nav: unknown = Reflect.get(globalThis, "navigator");
    if (typeof nav === "object" && nav !== null && "clipboard" in nav) {
      const clipboard: unknown = Reflect.get(nav, "clipboard");
      if (typeof clipboard === "object" && clipboard !== null && "writeText" in clipboard) {
        const writeText: unknown = Reflect.get(clipboard, "writeText");
        if (typeof writeText === "function") {
          await Promise.resolve(Reflect.apply(writeText, clipboard, [text]));
          return true;
        }
      }
    }
    return false;
  }

  async readClipboard(): Promise<string | null> {
    const readText = this.#adapter?.clipboard?.readText;
    if (readText !== undefined) {
      return readText();
    }
    return null;
  }

  async openFileDialog(
    options: ElectronFileDialogOptions,
  ): Promise<readonly ElectronSelectedFile[] | null> {
    const dialog = this.#adapter?.openFileDialog;
    if (dialog !== undefined) {
      return dialog(options);
    }
    return null;
  }

  getFilePath(file: unknown): string | undefined {
    const resolver = this.#adapter?.getFilePath;
    if (resolver !== undefined) {
      return resolver(file);
    }
    if (typeof file === "object" && file !== null && "path" in file) {
      const candidate: unknown = Reflect.get(file, "path");
      return typeof candidate === "string" ? candidate : undefined;
    }
    return undefined;
  }

  getNativeDarkMode(): boolean | null {
    const theme = this.#adapter?.nativeTheme;
    if (theme !== undefined) {
      return theme.shouldUseDarkColors();
    }
    return null;
  }

  getNativeReducedTransparency(): boolean | null {
    const fn = this.#adapter?.nativeTheme?.prefersReducedTransparency;
    if (fn !== undefined) {
      return fn();
    }
    return null;
  }

  subscribeNativeTheme(listener: () => void): () => void {
    const subscribe = this.#adapter?.nativeTheme?.subscribe;
    if (subscribe !== undefined) {
      return subscribe(listener);
    }
    return (): void => {};
  }

  performHapticFeedback(event: string): boolean {
    const fn = this.#adapter?.haptics?.performFeedback;
    if (fn !== undefined) {
      fn(event);
      return true;
    }
    return false;
  }

  async showNativeContextMenu(
    items: readonly ElectronContextMenuItem[],
    position?: { readonly x: number; readonly y: number },
  ): Promise<string | null> {
    const fn = this.#adapter?.contextMenu?.showNativeMenu;
    if (fn !== undefined) {
      return fn(items, position);
    }
    return null;
  }

  protected override onMount(): void {
    const subscribeFocus = this.#adapter?.windowControls?.subscribeFocus;
    if (subscribeFocus !== undefined) {
      this.registerDisposable(
        subscribeFocus((focused: boolean): void => {
          this.model.setWindowFocused(focused);
        }),
      );
    }
  }
}
