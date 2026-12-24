import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  bootstrapIconNames,
  bootstrapIconPaths,
  Box,
  ClipboardController,
  IconRegistryController,
  NativeStyleNormalizerController,
  PlatformDetectorController,
  PortalPrimitive,
  StructuralIcon,
  structuralToBootstrapIconMap,
  TextPrimitive,
} from "../../../dist/primitives/index.web.js";

import type { StructuralIconName } from "../../../dist/primitives/index.web.js";

const ALL_STRUCTURAL_ICON_NAMES: readonly StructuralIconName[] = [
  "chevron-down",
  "chevron-up",
  "chevron-left",
  "chevron-right",
  "check",
  "minus",
  "close",
  "search",
  "eye",
  "eye-off",
  "copy",
  "info",
  "alert-triangle",
  "alert-circle",
  "check-circle",
  "calendar",
  "clock",
  "upload",
  "plus",
  "star",
  "grip",
  "more-horizontal",
  "external-link",
  "play",
  "pause",
  "volume",
  "mic",
  "send",
  "stop",
  "arrow-up",
  "refresh",
  "trash",
  "volume-off",
  "maximize",
  "minimize",
  "pipette",
  "file",
  "image",
  "bold",
  "italic",
  "code",
  "heading",
  "quote",
  "list",
  "undo",
  "redo",
  "fingerprint",
  "delete-left",
  "trending-up",
  "trending-down",
  "link",
  "image-off",
  "thumbs-up",
  "thumbs-down",
  "chevrons-up-down",
  "skip-back",
  "skip-forward",
];

function normalizeFontWeight(fontWeight: number): unknown {
  return NativeStyleNormalizerController.normalizeTextStyle({ fontWeight }).fontWeight;
}

await describe("primitives controllers and SSR safety", async () => {
  await it("exposes all 2,078 Bootstrap Icons with valid paths, type guard, and structural mapping", () => {
    assert.equal(bootstrapIconNames.length, 2078);
    assert.equal(Object.keys(bootstrapIconPaths).length, 2078);

    for (const iconName of bootstrapIconNames) {
      const entries = bootstrapIconPaths[iconName];
      assert.ok(entries.length > 0, `Missing paths for ${iconName}`);
      for (const entry of entries) {
        if (typeof entry === "string") {
          assert.ok(entry.length > 0);
        } else {
          assert.ok(entry[0].length > 0);
          const fillRule: string = entry[1];
          assert.ok(fillRule === "evenodd" || fillRule === "nonzero");
          if (entry[2] !== undefined) {
            assert.equal(typeof entry[2], "number");
          }
        }
      }
    }

    assert.equal(IconRegistryController.isBootstrapIconName("alarm"), true);
    assert.equal(IconRegistryController.isBootstrapIconName("heart-fill"), true);
    assert.equal(IconRegistryController.isBootstrapIconName("opencollective"), true);
    assert.equal(IconRegistryController.isBootstrapIconName("align-bottom"), true);
    assert.equal(IconRegistryController.isBootstrapIconName("toString"), false);
    assert.equal(IconRegistryController.isBootstrapIconName("constructor"), false);
    assert.equal(IconRegistryController.isBootstrapIconName("not-an-icon"), false);
    assert.equal(IconRegistryController.isBootstrapIconName(42), false);
    assert.equal(IconRegistryController.isBootstrapIconName(null), false);

    assert.equal(Object.keys(structuralToBootstrapIconMap).length, 57);
    for (const legacyName of ALL_STRUCTURAL_ICON_NAMES) {
      const mapped = structuralToBootstrapIconMap[legacyName];
      assert.equal(IconRegistryController.isBootstrapIconName(mapped), true);
    }
  });

  await it("reports platform kind and Apple platform detection via PlatformDetectorController", () => {
    const detector = new PlatformDetectorController();
    assert.equal(typeof PlatformDetectorController.isApplePlatform(), "boolean");
    assert.equal(detector.isApplePlatform(), PlatformDetectorController.isApplePlatform());
    assert.equal(PlatformDetectorController.getPlatformKind(), "web");
    assert.equal(detector.getPlatformKind(), "web");
  });

  await it("normalizes CSS styles into React Native viewStyle and extractedTextStyle", () => {
    const { viewStyle, extractedTextStyle } = NativeStyleNormalizerController.normalizeViewStyle({
      display: "inline-flex",
      width: "24px",
      height: "100%",
      aspectRatio: "16 / 9",
      flex: "0 0 100%",
      position: "fixed",
      inset: "8px",
      insetInlineStart: "12px",
      paddingInline: "16px",
      paddingBlock: 8,
      paddingInlineStart: "4px",
      paddingInlineEnd: "6px",
      marginInline: 10,
      marginBlock: "14px",
      marginInlineStart: "2px",
      marginInlineEnd: "3px",
      borderInlineStartWidth: 2,
      borderInlineEndWidth: 1,
      borderInlineStartColor: "#111",
      borderInlineEndColor: "#222",
      borderStyle: "none",
      overflow: "auto",
      overflowX: "hidden",
      overflowY: "scroll",
      transform: "translate(10px, 20px) scale(1.2) rotate(45deg)",
      visibility: "hidden",
      cursor: "pointer",
      boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
      backdropFilter: "blur(8px)",
      gridTemplateRows: "1fr",
      color: "#112233",
      fontFamily: '"Inter", system-ui, sans-serif',
      fontSize: "20px",
      fontWeight: 600,
      lineHeight: "28px",
      letterSpacing: "0.04em",
      textAlign: "start",
      textDecoration: "underline",
      fontVariantNumeric: "tabular-nums",
    });

    assert.equal(viewStyle.display, "flex");
    assert.equal(viewStyle.flexDirection, "row");
    assert.equal(viewStyle.width, 24);
    assert.equal(viewStyle.height, "100%");
    assert.equal(viewStyle.aspectRatio, 16 / 9);
    assert.equal(viewStyle.flexGrow, 0);
    assert.equal(viewStyle.flexShrink, 0);
    assert.equal(viewStyle.flexBasis, "100%");
    assert.equal(viewStyle.position, "absolute");
    assert.equal(viewStyle.top, 8);
    assert.equal(viewStyle.right, 8);
    assert.equal(viewStyle.bottom, 8);
    assert.equal(viewStyle.left, 8);
    assert.equal(viewStyle.start, 12);
    assert.equal(viewStyle.paddingHorizontal, 16);
    assert.equal(viewStyle.paddingVertical, 8);
    assert.equal(viewStyle.paddingStart, 4);
    assert.equal(viewStyle.paddingEnd, 6);
    assert.equal(viewStyle.marginHorizontal, 10);
    assert.equal(viewStyle.marginVertical, 14);
    assert.equal(viewStyle.marginStart, 2);
    assert.equal(viewStyle.marginEnd, 3);
    assert.equal(viewStyle.borderStartWidth, 2);
    assert.equal(viewStyle.borderEndWidth, 1);
    assert.equal(viewStyle.borderStartColor, "#111");
    assert.equal(viewStyle.borderEndColor, "#222");
    assert.equal(viewStyle.borderStyle, undefined);
    assert.equal(viewStyle.overflow, "scroll");
    assert.equal(viewStyle.overflowX, undefined);
    assert.equal(viewStyle.overflowY, undefined);
    assert.equal(viewStyle.opacity, 0);
    assert.equal(viewStyle.visibility, undefined);
    assert.equal(viewStyle.cursor, undefined);
    assert.equal(viewStyle.boxShadow, undefined);
    assert.equal(viewStyle.backdropFilter, undefined);
    assert.equal(viewStyle.gridTemplateRows, undefined);
    assert.deepEqual(viewStyle.transform, [
      { translateX: 10 },
      { translateY: 20 },
      { scale: 1.2 },
      { rotate: "45deg" },
    ]);

    assert.equal(viewStyle.color, undefined);
    assert.equal(extractedTextStyle.color, "#112233");
    assert.equal(extractedTextStyle.fontFamily, "Inter");
    assert.equal(extractedTextStyle.fontSize, 20);
    assert.equal(extractedTextStyle.fontWeight, "600");
    assert.equal(extractedTextStyle.lineHeight, 28);
    assert.equal(extractedTextStyle.letterSpacing, 0.8);
    assert.equal(extractedTextStyle.textAlign, "left");
    assert.equal(extractedTextStyle.textDecorationLine, "underline");
    assert.deepEqual(extractedTextStyle.fontVariant, ["tabular-nums"]);
  });

  await it("normalizes native text style with inherited defaults and generic font fallback", () => {
    const resolved = NativeStyleNormalizerController.normalizeTextStyle(
      {
        fontFamily: "system-ui, -apple-system, sans-serif",
        letterSpacing: "0.05em",
        color: "#000000",
      },
      { color: "#999999", fontSize: 20, fontFamily: "Geist" },
    );

    assert.equal(resolved.color, "#000000");
    assert.equal(resolved.fontSize, 20);
    assert.equal(resolved.fontFamily, "Geist");
    assert.equal(resolved.letterSpacing, 1);

    const genericOnly = NativeStyleNormalizerController.normalizeViewStyle({
      fontFamily: "ui-monospace, monospace",
    });
    assert.equal(genericOnly.extractedTextStyle.fontFamily, undefined);
  });

  await it("strips web-only animation, perspective, clip-path, viewport, calc, mask, and layout keys", () => {
    const first = NativeStyleNormalizerController.normalizeViewStyle({
      width: 120,
      transformOrigin: "center top",
      perspective: "800px",
      willChange: "transform, opacity",
      backgroundPosition: "center center",
      clipPath: "inset(0 round 8px)",
      scrollBehavior: "smooth",
      animationDelay: "150ms",
      animationFillMode: "forwards",
      maskImage: "linear-gradient(black, transparent)",
      WebkitMaskImage: "linear-gradient(black, transparent)",
      resize: "vertical",
      textWrap: "balance",
      boxDecorationBreak: "clone",
    });

    assert.equal(first.viewStyle.width, 120);
    assert.equal(first.viewStyle.transformOrigin, undefined);
    assert.equal(first.viewStyle.perspective, undefined);
    assert.equal(first.viewStyle.willChange, undefined);
    assert.equal(first.viewStyle.backgroundPosition, undefined);
    assert.equal(first.viewStyle.clipPath, undefined);
    assert.equal(first.viewStyle.scrollBehavior, undefined);
    assert.equal(first.viewStyle.animationDelay, undefined);
    assert.equal(first.viewStyle.animationFillMode, undefined);
    assert.equal(first.viewStyle.maskImage, undefined);
    assert.equal(first.viewStyle.WebkitMaskImage, undefined);
    assert.equal(first.viewStyle.resize, undefined);
    assert.equal(first.viewStyle.textWrap, undefined);
    assert.equal(first.viewStyle.boxDecorationBreak, undefined);

    const second = NativeStyleNormalizerController.normalizeViewStyle({
      width: "100vw",
      height: "calc(100% - 16px)",
      minHeight: "50vh",
      color: "inherit",
      borderTopStyle: "solid",
      borderInlineEndStyle: "dashed",
      verticalAlign: "middle",
      animationPlayState: "paused",
      backgroundRepeat: "no-repeat",
    });

    assert.equal(second.viewStyle.width, undefined);
    assert.equal(second.viewStyle.height, undefined);
    assert.equal(second.viewStyle.minHeight, undefined);
    assert.equal(second.viewStyle.borderTopStyle, undefined);
    assert.equal(second.viewStyle.borderInlineEndStyle, undefined);
    assert.equal(second.viewStyle.verticalAlign, undefined);
    assert.equal(second.viewStyle.animationPlayState, undefined);
    assert.equal(second.viewStyle.backgroundRepeat, undefined);
    assert.equal(second.extractedTextStyle.color, undefined);
  });

  await it("resolves custom property fallbacks and hidden underlines in native styles", () => {
    const surface = NativeStyleNormalizerController.normalizeViewStyle({
      backgroundColor: "var(--vx-backdrop, #ffffff)",
      borderColor: "var(--vx-backdrop, rgb(1, 2, 3))",
    });
    assert.equal(surface.viewStyle.backgroundColor, "#ffffff");
    assert.equal(surface.viewStyle.borderColor, "rgb(1, 2, 3)");

    const visible = NativeStyleNormalizerController.normalizeTextStyle({
      textDecoration: "underline",
      textDecorationColor: "#2563eb",
      textDecorationThickness: "from-font",
      textUnderlineOffset: "0.18em",
    });
    assert.equal(visible.textDecorationLine, "underline");
    const hidden = NativeStyleNormalizerController.normalizeTextStyle({
      textDecoration: "underline",
      textDecorationColor: "transparent",
    });
    assert.equal(hidden.textDecorationLine, "none");
    for (const key of ["textDecorationThickness", "textUnderlineOffset", "textDecorationColor"]) {
      assert.equal(Object.hasOwn(visible, key), false, key);
    }
  });

  await it("converts rem lengths and drops the ones React Native cannot lay out", () => {
    const { viewStyle } = NativeStyleNormalizerController.normalizeViewStyle({
      padding: "1rem",
      gap: "0.5rem",
      width: "fit-content",
      minWidth: "min-content",
      flexBasis: "12ch",
      marginTop: "2em",
    });
    assert.deepEqual(viewStyle, { padding: 16, gap: 8, width: "fit-content" });
  });

  await it("keeps percentage translates and unitless string line heights in native styles", () => {
    const centred = NativeStyleNormalizerController.normalizeViewStyle({
      transform: "translate(-50%, -50%) scale(1.18)",
    });
    assert.deepEqual(centred.viewStyle.transform, [
      { translateX: "-50%" },
      { translateY: "-50%" },
      { scale: 1.18 },
    ]);

    const mixed = NativeStyleNormalizerController.normalizeViewStyle({
      transform: "translateX(-50%) translateY(4px)",
    });
    assert.deepEqual(mixed.viewStyle.transform, [{ translateX: "-50%" }, { translateY: 4 }]);

    assert.equal(
      NativeStyleNormalizerController.normalizeViewStyle({ fontSize: 20, lineHeight: "1.5" })
        .extractedTextStyle.lineHeight,
      30,
    );
    assert.equal(
      NativeStyleNormalizerController.normalizeViewStyle({ fontSize: 20, lineHeight: "150%" })
        .extractedTextStyle.lineHeight,
      30,
    );
    assert.equal(
      NativeStyleNormalizerController.normalizeViewStyle({ fontSize: 20, lineHeight: "28px" })
        .extractedTextStyle.lineHeight,
      28,
    );
    assert.equal(
      NativeStyleNormalizerController.normalizeViewStyle({ fontSize: 20, lineHeight: "24" })
        .extractedTextStyle.lineHeight,
      24,
    );
  });

  await it("manages clipboard copy state, reset timer, empty rejection, and error handling in ClipboardController", async () => {
    const controller = new ClipboardController(20);
    const written: string[] = [];

    try {
      assert.equal(controller.getState().copied, false);

      const emptyRejected = await controller.copyWithWriter(
        "",
        (value: string) => {
          written.push(value);
        },
        { rejectEmpty: true },
      );
      assert.equal(emptyRejected, false);
      assert.equal(written.length, 0);

      const missingWriter = await controller.copyWithWriter("hello", null);
      assert.equal(missingWriter, false);

      const failedWriter = await controller.copyWithWriter("hello", () => {
        throw new Error("denied");
      });
      assert.equal(failedWriter, false);
      assert.equal(controller.getState().copied, false);

      controller.syncResetDelay(15);
      const copied = await controller.copyWithWriter("hello world", (value: string) => {
        written.push(value);
      });
      assert.equal(copied, true);
      assert.deepEqual(written, ["hello world"]);
      assert.equal(controller.getState().copied, true);

      await new Promise<void>((resolve) => {
        setTimeout(resolve, 35);
      });
      assert.equal(controller.getState().copied, false);
    } finally {
      controller.unmount();
    }
  });

  await it("supports SSR static markup rendering without browser globals", () => {
    const html = DomTestController.renderSsr(
      createElement(
        Box,
        { as: "main" },
        createElement(TextPrimitive, { as: "h1" }, "SSR Primitives"),
        createElement(StructuralIcon, { name: "check", ariaLabel: "Complete" }),
        createElement(PortalPrimitive, null, createElement(TextPrimitive, null, "SSR Portal")),
      ),
    );
    assert.ok(html.includes("<main"));
    assert.ok(html.includes("SSR Primitives"));
    assert.ok(html.includes('data-vx-icon="check"'));
    assert.ok(html.includes("SSR Portal"));
  });

  await it("rounds font weights to the steps React Native knows and inherits the brand's font", () => {
    assert.deepEqual(
      [40, 440, 510, 650, 980].map((weight) => normalizeFontWeight(weight)),
      ["100", "400", "500", "700", "900"],
    );
    assert.deepEqual(
      NativeStyleNormalizerController.normalizeTextStyle(
        { fontSize: 14 },
        NativeStyleNormalizerController.inheritedToRecord({
          fontFamily: "'Brand Sans', system-ui, sans-serif",
          fontWeight: 430,
        }),
      ),
      { fontFamily: "Brand Sans", fontSize: 14, fontWeight: "400" },
    );
  });
});
