import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { QrCode } from "../../../../dist/components/qr-code/index.js";

await describe("QrCode", async () => {
  await it("renders QR matrix paths via VectorCanvas with rounded modules and centered logo slot", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(QrCode, {
          value: "https://voloux.dev",
          size: 200,
          errorCorrection: "H",
          rounded: true,
          logo: createElement("span", null, "VX"),
          testId: "qr",
        }),
      ),
    );

    try {
      const svg = view.getByTestId("qr-svg");
      assert.equal(svg.getAttribute("role"), "img");
      assert.equal(svg.getAttribute("aria-label"), "QR code for https://voloux.dev");
      const pathEls = svg.querySelectorAll("path");
      assert.equal(pathEls.length, 2);
      const fgPath = pathEls[1];
      assert.ok((fgPath?.getAttribute("d") ?? "").includes("A "));

      const logoSlot = view.getByTestId("qr-logo");
      assert.equal(logoSlot.textContent, "VX");
    } finally {
      view.unmount();
    }
  });

  await it("renders high-contrast QR code in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(QrCode, { value: "VOLOUX-2026", errorCorrection: "Q" }),
      ),
    );
    assert.ok(html.includes('aria-label="QR code for VOLOUX-2026"'));
    assert.ok(html.includes("#09090b"));
    assert.ok(html.includes("#ffffff"));
  });
});
