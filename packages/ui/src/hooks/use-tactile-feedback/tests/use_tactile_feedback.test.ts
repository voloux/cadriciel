import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useTactileFeedback } from "../../../../dist/hooks/use-tactile-feedback/index.js";

import type { VolouxConfig } from "@voloux/ui/config";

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

function attachMockVibrate(): {
  readonly calls: Array<number | readonly number[]>;
  readonly restore: () => void;
} {
  const calls: Array<number | readonly number[]> = [];
  const target = globalThis.navigator;
  const originalDescriptor = Object.getOwnPropertyDescriptor(target, "vibrate");
  const mockVibrate = (pattern: number | readonly number[]): boolean => {
    calls.push(pattern);
    return true;
  };

  Object.defineProperty(target, "vibrate", {
    configurable: true,
    writable: true,
    value: mockVibrate,
  });

  const restore = (): void => {
    if (originalDescriptor !== undefined) {
      Object.defineProperty(target, "vibrate", originalDescriptor);
    } else {
      Reflect.deleteProperty(target, "vibrate");
    }
  };

  return { calls, restore };
}

type TactileSnapshot = ReturnType<typeof useTactileFeedback>;

function useTactileProbe(props: { readonly onCapture: (value: TactileSnapshot) => void }): null {
  const value = useTactileFeedback();
  props.onCapture(value);
  return null;
}

await describe("useTactileFeedback", async () => {
  await it("triggers haptics and respects scalar config.interaction.haptics", () => {
    let snapshot: TactileSnapshot | undefined;
    const onCapture = (value: TactileSnapshot): void => {
      snapshot = value;
    };

    const enabledConfig = createTestConfig({ interaction: { haptics: "standard", audio: "none" } });
    const disabledConfig = createTestConfig({ interaction: { haptics: "none", audio: "none" } });

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: enabledConfig },
        createElement(useTactileProbe, { onCapture }),
      ),
    );
    const vibrateMock = attachMockVibrate();

    try {
      assert.ok(snapshot !== undefined);
      snapshot.trigger("impactMedium");
      assert.equal(vibrateMock.calls.length, 1);

      snapshot.cancel();
      assert.equal(vibrateMock.calls.at(-1), 0);

      view.rerender(
        createElement(
          VolouxProvider,
          { config: disabledConfig },
          createElement(useTactileProbe, { onCapture }),
        ),
      );

      const countBefore = vibrateMock.calls.length;
      snapshot.trigger("impactHeavy");
      assert.equal(vibrateMock.calls.length, countBefore);
    } finally {
      vibrateMock.restore();
      view.unmount();
    }
  });
});
