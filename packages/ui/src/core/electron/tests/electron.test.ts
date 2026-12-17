import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  ElectronBridgeController,
  RuntimePlatformModel,
} from "../../../../dist/core/electron/index.js";

import type { ElectronAdapter } from "../../../../dist/core/electron/index.js";

await describe("@voloux/ui/core/electron", async () => {
  await it("detects platform kind, OS family, title-bar insets, and window focus lifecycle", () => {
    let focusListener: ((focused: boolean) => void) | undefined;
    const adapter: ElectronAdapter = {
      platform: "darwin",
      windowControls: {
        titleBarInsets: { top: 28, right: 0, bottom: 0, left: 72 },
        isFocused: () => true,
        subscribeFocus: (listener) => {
          focusListener = listener;
          return () => {
            focusListener = undefined;
          };
        },
      },
    };

    const controller = new ElectronBridgeController(adapter, "nonce-abc");
    assert.equal(controller.isElectronRuntime(), true);
    assert.equal(controller.isApplePlatform(), true);
    assert.deepEqual(controller.getTitleBarInsets(), { top: 28, right: 0, bottom: 0, left: 72 });
    assert.equal(controller.getState().styleNonce, "nonce-abc");
    assert.equal(controller.getState().isWindowFocused, true);

    controller.mount();
    assert.equal(typeof focusListener, "function");
    focusListener?.(false);
    assert.equal(controller.getState().isWindowFocused, false);
    controller.unmount();
    assert.equal(focusListener, undefined);
  });

  await it("sanitizes external URLs and bridges clipboard, file paths, theme, haptics, and context menus", async () => {
    const openedUrls: string[] = [];
    const hapticEvents: string[] = [];
    let storedClipboard = "";

    const adapter: ElectronAdapter = {
      platform: "win32",
      openExternal: (url) => {
        openedUrls.push(url);
      },
      clipboard: {
        writeText: (text) => {
          storedClipboard = text;
        },
        readText: async () => {
          await Promise.resolve();
          return storedClipboard;
        },
      },
      openFileDialog: async () => {
        await Promise.resolve();
        return [
          { name: "report.pdf", path: "/tmp/report.pdf", size: 512, type: "application/pdf" },
        ];
      },
      getFilePath: (file) =>
        typeof file === "object" && file !== null && "customPath" in file
          ? String(Reflect.get(file, "customPath"))
          : undefined,
      nativeTheme: { shouldUseDarkColors: () => true, prefersReducedTransparency: () => false },
      haptics: {
        performFeedback: (event) => {
          hapticEvents.push(event);
        },
      },
      contextMenu: {
        showNativeMenu: async () => {
          await Promise.resolve();
          return "copy";
        },
      },
    };

    const controller = new ElectronBridgeController(adapter);
    assert.equal(controller.isApplePlatform(), false);
    assert.equal(await controller.openExternal(["javascript", "alert(1)"].join(":")), false);
    assert.equal(await controller.openExternal("https://voloux.dev/docs"), true);
    assert.deepEqual(openedUrls, ["https://voloux.dev/docs"]);

    assert.equal(await controller.writeClipboard("hello"), true);
    assert.equal(await controller.readClipboard(), "hello");
    assert.equal(controller.getFilePath({ customPath: "/a/b.txt" }), "/a/b.txt");
    assert.equal(controller.getNativeDarkMode(), true);
    assert.equal(controller.getNativeReducedTransparency(), false);
    assert.equal(controller.performHapticFeedback("generic"), true);
    assert.deepEqual(hapticEvents, ["generic"]);
    assert.equal(await controller.showNativeContextMenu([{ id: "copy", label: "Copy" }]), "copy");

    const fallbackModel = new RuntimePlatformModel({ adapter: null });
    assert.equal(fallbackModel.getState().platformKind, "web");
    assert.deepEqual(fallbackModel.getState().titleBarInsets, RuntimePlatformModel.ZERO_INSETS);
  });
});
