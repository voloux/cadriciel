import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  QrCode,
  QrCodeController,
  QrCodeModel,
  QrCodeStyleResolver,
} from "../../../../dist/components/qr-code/index.js";

await describe("QrCode", async () => {
  await it("renders QR matrix paths via VectorCanvas with rounded modules and centered logo slot", () => {
    const view = DomTestController.renderWeb(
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

  await it("encodes at the requested error-correction level without a doubled quiet zone", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(QrCode, {
          value: "HELLO",
          size: 84,
          errorCorrection: "H",
          quietZone: 0,
          testId: "qr-h",
        }),
        createElement(QrCode, {
          value: "https://voloux.dev",
          size: 116,
          quietZone: 0,
          logo: createElement("span", null, "VX"),
          testId: "qr-logo",
        }),
      ),
    );

    try {
      for (const id of ["qr-h-svg", "qr-logo-svg"]) {
        const fg = view.getByTestId(id).querySelectorAll("path")[1];
        assert.ok((fg?.getAttribute("d") ?? "").startsWith("M 0 0 L 4 0 L 4 4 L 0 4 Z"));
      }
    } finally {
      view.unmount();
    }
  });

  await it("falls back to a lower level, then to an error state, instead of truncating the payload", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(QrCode, { value: "a".repeat(100), errorCorrection: "H", testId: "qr-fit" }),
        createElement(QrCode, { value: "a".repeat(200), testId: "qr-over" }),
      ),
    );

    try {
      const fit = view.getByTestId("qr-fit-svg");
      assert.equal(fit.getAttribute("role"), "img");
      assert.equal(fit.querySelectorAll("path").length, 2);

      const over = view.getByTestId("qr-over-svg");
      assert.equal(over.getAttribute("role"), null);
      assert.equal(over.getAttribute("aria-hidden"), "true");
      assert.equal(over.querySelectorAll("path").length, 1);
      assert.equal(view.getByTestId("qr-over-error").getAttribute("role"), "alert");
    } finally {
      view.unmount();
    }
  });

  await it("renders high-contrast QR code in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("computes QR paths and capacity fallback via QrCodeModel and QrCodeController", () => {
    const model = new QrCodeModel({
      value: "HELLO",
      size: 100,
      errorCorrection: "H",
      rounded: false,
      hasLogo: false,
      foregroundColor: "#09090b",
      backgroundColor: "#ffffff",
      quietZone: 2,
    });
    const controller = new QrCodeController(model);
    assert.equal(controller.getState().isOverCapacity, false);
    assert.equal(controller.getState().resolvedCorrection, "H");
    assert.equal(controller.getState().paths.length, 2);
    assert.equal(typeof QrCodeStyleResolver.resolve, "function");
  });

  await it("shrinks as a whole in a narrow container", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(QrCode, { value: "https://voloux.dev", size: 240, testId: "qr" }),
      ),
    );
    try {
      const { style } = view.getByTestId("qr");
      assert.deepEqual([style.width, style.maxWidth, style.flexShrink], ["240px", "100%", "0"]);
      const canvas = view.getByTestId("qr").querySelector("svg");
      assert.ok(canvas !== null);
      assert.equal(canvas.parentElement?.style.aspectRatio, "1 / 1");
      assert.deepEqual([canvas.style.width, canvas.style.height], ["100%", "100%"]);
    } finally {
      view.unmount();
    }
  });
});
