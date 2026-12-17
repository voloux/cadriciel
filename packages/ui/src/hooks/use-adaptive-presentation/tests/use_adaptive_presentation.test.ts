import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useAdaptivePresentation } from "../../../../dist/hooks/use-adaptive-presentation/index.js";

function useAdaptiveProbe(props: {
  readonly onCapture: (mode: "web-style" | "native-style") => void;
}): null {
  const mode = useAdaptivePresentation();
  props.onCapture(mode);
  return null;
}

await describe("useAdaptivePresentation", async () => {
  await it("resolves native-style and web-style from config", () => {
    const captured: Array<"web-style" | "native-style"> = [];
    const onCapture = (mode: "web-style" | "native-style"): void => {
      captured.push(mode);
    };

    const nativeConfig = {
      version: "1.0" as const,
      preset: "flat" as const,
      palette: { brand: "#2563eb", neutral: "#64748b" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      layout: { adaptivePresentation: "native-style" as const },
    };

    const webConfig = { ...nativeConfig, layout: { adaptivePresentation: "web-style" as const } };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: nativeConfig },
        createElement(useAdaptiveProbe, { onCapture }),
      ),
    );
    try {
      assert.equal(captured.at(-1), "native-style");
      view.rerender(
        createElement(
          VolouxProvider,
          { config: webConfig },
          createElement(useAdaptiveProbe, { onCapture }),
        ),
      );
      assert.equal(captured.at(-1), "web-style");
    } finally {
      view.unmount();
    }
  });

  await it("is SSR-safe and resolves explicit web-style without DOM globals", () => {
    let captured: "web-style" | "native-style" | undefined;
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat", layout: { adaptivePresentation: "web-style" } } },
        createElement(useAdaptiveProbe, {
          onCapture: (mode) => {
            captured = mode;
          },
        }),
      ),
    );
    assert.equal(captured, "web-style");
    assert.equal(typeof html, "string");
  });
});
