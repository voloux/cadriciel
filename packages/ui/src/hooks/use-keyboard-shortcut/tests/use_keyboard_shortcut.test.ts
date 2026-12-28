import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ShortcutRegistryController } from "@voloux/ui/core";
import { PlatformDetectorController } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import { useKeyboardShortcut } from "../../../../dist/hooks/use-keyboard-shortcut/index.js";

import type { VolouxConfig } from "@voloux/ui/config";
import type { ShortcutKeyEvent } from "@voloux/ui/core";

function createTestConfig(overrides: Partial<VolouxConfig> = {}): VolouxConfig {
  return {
    version: "1.0",
    preset: "flat",
    palette: { brand: "#2563eb", neutral: "#64748b" },
    typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 8 },
    ...overrides,
  };
}

function useShortcutProbe(props: {
  readonly combo: string;
  readonly enabled?: boolean | undefined;
  readonly allowInEditable?: boolean | undefined;
  readonly preventDefault?: boolean | undefined;
  readonly scopeDepth?: number | undefined;
  readonly handler: (event: ShortcutKeyEvent) => void;
}): null {
  useKeyboardShortcut({
    combo: props.combo,
    enabled: props.enabled,
    allowInEditable: props.allowInEditable,
    preventDefault: props.preventDefault,
    scopeDepth: props.scopeDepth,
    handler: props.handler,
  });
  return null;
}

function press(key: string, code: string): void {
  act(() => {
    document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, code, key }));
  });
}

await describe("useKeyboardShortcut", async () => {
  await it("triggers single-key and modifier shortcuts and honors preventDefault", () => {
    ShortcutRegistryController.clearForTests();
    const triggered: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(useShortcutProbe, {
          combo: "/",
          handler: () => {
            triggered.push("slash");
          },
        }),
        createElement(useShortcutProbe, {
          combo: "Mod+K",
          handler: () => {
            triggered.push("mod-k");
          },
        }),
      ),
    );

    try {
      const slashEvent = new KeyboardEvent("keydown", {
        key: "/",
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(slashEvent);
      });
      assert.deepEqual(triggered, ["slash"]);
      assert.equal(slashEvent.defaultPrevented, true);

      // Mismatched modifier does not fire Mod+K
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "k", bubbles: true, cancelable: true }),
        );
      });
      assert.deepEqual(triggered, ["slash"]);

      const isApple = PlatformDetectorController.isApplePlatform();
      const modEvent = new KeyboardEvent("keydown", {
        key: "k",
        metaKey: isApple,
        ctrlKey: !isApple,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(modEvent);
      });
      assert.deepEqual(triggered, ["slash", "mod-k"]);
      assert.equal(modEvent.defaultPrevented, true);

      // Single binding with preventDefault: false leaves event un-prevented
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig() },
          createElement(useShortcutProbe, {
            combo: "Shift+Alt+P",
            preventDefault: false,
            handler: () => {
              triggered.push("shift-alt-p");
            },
          }),
        ),
      );
      const noPreventEvent = new KeyboardEvent("keydown", {
        key: "p",
        shiftKey: true,
        altKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(noPreventEvent);
      });
      assert.deepEqual(triggered, ["slash", "mod-k", "shift-alt-p"]);
      assert.equal(noPreventEvent.defaultPrevented, false);
    } finally {
      view.unmount();
      ShortcutRegistryController.clearForTests();
    }
  });

  await it("matches sequential key chords within chordTimeoutMs and drops expired chords", (t) => {
    t.mock.timers.enable({ apis: ["Date"] });
    ShortcutRegistryController.clearForTests();
    let chordCount = 0;

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: { shortcuts: { enabled: true, chordTimeoutMs: 200 } },
          }),
        },
        createElement(useShortcutProbe, {
          combo: "g i",
          handler: () => {
            chordCount += 1;
          },
        }),
      ),
    );

    try {
      // Within 200ms timeout -> chord fires
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "g", bubbles: true, cancelable: true }),
        );
      });
      t.mock.timers.tick(100);
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "i", bubbles: true, cancelable: true }),
        );
      });
      assert.equal(chordCount, 1);

      // Exceeding 200ms timeout -> chord expires and does not fire
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "g", bubbles: true, cancelable: true }),
        );
      });
      t.mock.timers.tick(250);
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "i", bubbles: true, cancelable: true }),
        );
      });
      assert.equal(chordCount, 1);
    } finally {
      view.unmount();
      ShortcutRegistryController.clearForTests();
    }
  });

  await it("passes a press on once, however many shortcuts are listening", () => {
    ShortcutRegistryController.clearForTests();
    const fired: string[] = [];
    const shortcuts = ["g d", "Mod+K", "x", "g i"].map((combo) =>
      createElement(useShortcutProbe, {
        combo,
        key: combo,
        preventDefault: false,
        handler: () => {
          fired.push(combo);
        },
      }),
    );
    const view = DomTestController.renderWeb(
      createElement(VolouxProvider, { config: createTestConfig() }, ...shortcuts),
    );
    try {
      press("x", "KeyX");
      assert.deepEqual(fired.splice(0), ["x"]);
      press("g", "KeyG");
      press("d", "KeyD");
      assert.deepEqual(fired.splice(0), ["g d"]);
      // The same places on a Russian keyboard.
      press("п", "KeyG");
      press("ш", "KeyI");
      assert.deepEqual(fired.splice(0), ["g i"]);
    } finally {
      view.unmount();
      ShortcutRegistryController.clearForTests();
    }
  });

  await it("leaves the events alone that Chrome sends for a field that it fills in", () => {
    ShortcutRegistryController.clearForTests();
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(useShortcutProbe, { combo: "x", handler: () => undefined }),
      ),
    );
    const errors: unknown[] = [];
    const record = (event: Event): void => {
      errors.push(event);
    };
    const window = document.defaultView;
    assert.ok(window);
    window.addEventListener("error", record);
    try {
      act(() => {
        document.dispatchEvent(new Event("keydown", { bubbles: true }));
      });
      assert.deepEqual(errors, []);
    } finally {
      window.removeEventListener("error", record);
      view.unmount();
      ShortcutRegistryController.clearForTests();
    }
  });

  await it("ignores input-focused events unless allowInEditable is true and respects disabled states", () => {
    ShortcutRegistryController.clearForTests();
    const events: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement("input", { type: "text", "data-testid": "text-input" }),
        createElement(useShortcutProbe, {
          combo: "a",
          allowInEditable: false,
          handler: () => {
            events.push("blocked-in-input");
          },
        }),
        createElement(useShortcutProbe, {
          combo: "Escape",
          allowInEditable: true,
          handler: () => {
            events.push("allowed-in-input");
          },
        }),
        createElement(useShortcutProbe, {
          combo: "b",
          enabled: false,
          handler: () => {
            events.push("disabled-local");
          },
        }),
      ),
    );

    try {
      const input = view.getByTestId("text-input");
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }),
        );
      });
      assert.equal(events.length, 0);

      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
        );
      });
      assert.deepEqual(events, ["allowed-in-input"]);

      // Local enabled: false does not fire even on document
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "b", bubbles: true, cancelable: true }),
        );
      });
      assert.deepEqual(events, ["allowed-in-input"]);

      // Global config.interaction.shortcuts.enabled: false suppresses all shortcuts
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig({ interaction: { shortcuts: { enabled: false } } }) },
          createElement(useShortcutProbe, {
            combo: "a",
            handler: () => {
              events.push("global-disabled");
            },
          }),
        ),
      );
      act(() => {
        document.dispatchEvent(
          new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }),
        );
      });
      assert.deepEqual(events, ["allowed-in-input"]);
    } finally {
      view.unmount();
      ShortcutRegistryController.clearForTests();
    }
  });
});
