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

import type { QrCodeState } from "../../../../dist/components/qr-code/index.js";

/** Counts the modules on a side of a code, and of the empty square in its middle. */
function measureCode(state: QrCodeState): { readonly modules: number; readonly cleared: number } {
  const darkPath = state.paths[1]?.d ?? "";
  const cellSize = Number(/^M 0 0 L (\S+) 0/u.exec(darkPath)?.[1]);
  const modules = Math.round(state.safeSize / cellSize);
  const dark = new Set<string>();
  for (const [, x, y] of darkPath.matchAll(/M (\S+) (\S+)/gu)) {
    dark.add([Number(x) / cellSize, Number(y) / cellSize].map(Math.round).join(","));
  }
  const middle = (modules - 1) / 2;
  let reach = 0;
  const isFree = (distance: number): boolean =>
    Array.from({ length: distance * 2 + 1 }, (_unused, index) => middle - distance + index).every(
      (along) =>
        [middle - distance, middle + distance].every(
          (across) =>
            !dark.has(`${String(along)},${String(across)}`) &&
            !dark.has(`${String(across)},${String(along)}`),
        ),
    );
  while (reach < middle && isFree(reach)) {
    reach += 1;
  }
  return { modules, cleared: reach * 2 - 1 };
}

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

  await it("can repair at least twice as much as a logo hides, or says that the content is too long", () => {
    const repairedShare = { L: 0.07, M: 0.15, Q: 0.25, H: 0.3 };
    const lengths = [1, 7, 8, 14, 15, 24, 25, 34, 35, 44, 45, 58, 59, 74, 75, 90, 106, 107, 134];
    for (const errorCorrection of [undefined, "L", "M"] as const) {
      for (const length of lengths) {
        const state = new QrCodeModel({
          value: "https://voloux.dev/a?b=1&c=2;".repeat(5).slice(0, length),
          size: 4100,
          errorCorrection,
          rounded: false,
          hasLogo: true,
          foregroundColor: "#000000",
          backgroundColor: "#ffffff",
          quietZone: 0,
        }).getState();
        assert.equal(state.isOverCapacity, length > 106);
        assert.equal(state.showLogo, length <= 106);
        if (state.resolvedCorrection !== null) {
          const { modules, cleared } = measureCode(state);
          assert.ok(cleared >= 5);
          const hiddenShare = (cleared / modules) ** 2;
          assert.ok(hiddenShare * 2 <= repairedShare[state.resolvedCorrection]);
          // The logo covers the free square, and nothing beside it.
          assert.ok(state.logoShare * modules <= cleared);
        }
      }
    }
  });

  await it("makes the logo smaller where a wide quiet zone leaves less room for the code", () => {
    const logoWidths = [4, 16].map((quietZone) => {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(QrCode, { value: "VOLOUX", quietZone, logo: "VX", testId: "qr" }),
        ),
      );
      try {
        return view.getByTestId("qr-logo").style.width;
      } finally {
        view.unmount();
      }
    });
    assert.deepEqual(logoWidths, ["24%", "14.8%"]);
  });
});
