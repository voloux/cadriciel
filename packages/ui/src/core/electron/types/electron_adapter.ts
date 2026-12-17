import type { ElectronContextMenuItem } from "./electron_context_menu_item.js";
import type { ElectronFileDialogOptions } from "./electron_file_dialog_options.js";
import type { ElectronSelectedFile } from "./electron_selected_file.js";
import type { ElectronWindowInsets } from "./electron_window_insets.js";

export interface ElectronAdapter {
  readonly platform?: string | undefined;
  readonly openExternal?: ((url: string) => Promise<void> | void) | undefined;
  readonly clipboard?:
    | {
        readonly writeText: (text: string) => Promise<void> | void;
        readonly readText?: (() => Promise<string> | string) | undefined;
      }
    | undefined;
  readonly openFileDialog?:
    | ((options: ElectronFileDialogOptions) => Promise<readonly ElectronSelectedFile[] | null>)
    | undefined;
  readonly getFilePath?: ((file: unknown) => string | undefined) | undefined;
  readonly nativeTheme?:
    | {
        readonly shouldUseDarkColors: () => boolean;
        readonly shouldUseInvertedColorScheme?: (() => boolean) | undefined;
        readonly prefersReducedTransparency?: (() => boolean) | undefined;
        readonly subscribe?: ((listener: () => void) => () => void) | undefined;
      }
    | undefined;
  readonly windowControls?:
    | {
        readonly isFocused?: (() => boolean) | undefined;
        readonly subscribeFocus?:
          | ((listener: (focused: boolean) => void) => () => void)
          | undefined;
        readonly titleBarInsets?: ElectronWindowInsets | undefined;
        readonly minimize?: (() => void) | undefined;
        readonly maximize?: (() => void) | undefined;
        readonly close?: (() => void) | undefined;
      }
    | undefined;
  readonly contextMenu?:
    | {
        readonly showNativeMenu?:
          | ((
              items: readonly ElectronContextMenuItem[],
              position?: { readonly x: number; readonly y: number },
            ) => Promise<string | null>)
          | undefined;
      }
    | undefined;
  readonly haptics?:
    | { readonly performFeedback?: ((event: string) => void) | undefined }
    | undefined;
}
