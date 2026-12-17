import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  AudioPrimitive,
  Box,
  FilePickerPrimitive,
  FocusScopePrimitive,
  Icon,
  IconAdapterContext,
  IconDefaultsContext,
  IconRegistryController,
  MeasuredView,
  MediaPrimitive,
  NativeStyleNormalizerController,
  PlatformDetectorController,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  ScrollViewPrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
  VectorCanvas,
  VideoPrimitive,
  bootstrapIconNames,
  bootstrapIconPaths,
  structuralIconPaths,
  structuralToBootstrapIconMap,
  useClipboard,
  useKeyboardHeight,
  useOutsidePress,
  useViewport,
} from "../dist/primitives/index.web.js";

import type { ReactElement } from "react";

import type { IconAdapter, StructuralIconName } from "../dist/primitives/index.web.js";

const ALL_ICON_NAMES: readonly StructuralIconName[] = [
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

await describe("@voloux/ui/primitives", async () => {
  await it("renders Box with semantic element, ARIA attributes, and dir", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          as: "section",
          id: "main-section",
          role: "region",
          ariaLabel: "Primary content",
          ariaExpanded: true,
          ariaBusy: false,
          dir: "rtl",
          testId: "box-el",
          style: { display: "flex", padding: 12 },
        },
        "Box content",
      ),
    );

    try {
      const el = tree.getByTestId("box-el");
      assert.equal(el.tagName, "SECTION");
      assert.equal(el.id, "main-section");
      assert.equal(el.getAttribute("role"), "region");
      assert.equal(el.getAttribute("aria-label"), "Primary content");
      assert.equal(el.getAttribute("aria-expanded"), "true");
      assert.equal(el.getAttribute("dir"), "rtl");
      assert.equal(el.textContent, "Box content");
    } finally {
      tree.unmount();
    }
  });

  await it("renders TextPrimitive with semantic tags, htmlFor, truncation, and selectable", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          TextPrimitive,
          { as: "label", htmlFor: "email-input", testId: "lbl" },
          "Email",
        ),
        createElement(
          TextPrimitive,
          { as: "h2", numberOfLines: 1, selectable: false, testId: "heading" },
          "Title",
        ),
      ),
    );

    try {
      const label = tree.getByTestId("lbl");
      assert.equal(label.tagName, "LABEL");
      assert.equal(label.getAttribute("for"), "email-input");

      const heading = tree.getByTestId("heading");
      assert.equal(heading.tagName, "H2");
      assert.equal(heading.style.whiteSpace, "nowrap");
      assert.equal(heading.style.textOverflow, "ellipsis");
      assert.equal(heading.style.userSelect, "none");
    } finally {
      tree.unmount();
    }
  });

  await it("handles PressablePrimitive click, keyboard Enter/Space, ariaDisabled, and href", () => {
    let pressCount = 0;
    let disabledPressCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "btn-active",
            ariaLabel: "Submit action",
            onPress: () => {
              pressCount += 1;
            },
          },
          "Submit",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "btn-aria-disabled",
            ariaDisabled: true,
            onPress: () => {
              disabledPressCount += 1;
            },
          },
          "Soft disabled",
        ),
        createElement(
          PressablePrimitive,
          { testId: "link-external", href: "https://example.com", target: "_blank" },
          "Visit",
        ),
      ),
    );

    try {
      const activeBtn = tree.getByTestId("btn-active");
      assert.equal(activeBtn.tagName, "BUTTON");
      assert.equal(activeBtn.getAttribute("type"), "button");

      act(() => {
        activeBtn.click();
      });
      assert.equal(pressCount, 1);

      DomTestController.dispatchKey(activeBtn, "Enter");
      assert.equal(pressCount, 2);

      DomTestController.dispatchKey(activeBtn, " ");
      assert.equal(pressCount, 3);

      const softDisabled = tree.getByTestId("btn-aria-disabled");
      assert.equal(softDisabled.getAttribute("aria-disabled"), "true");
      assert.equal(softDisabled.hasAttribute("disabled"), false);

      act(() => {
        softDisabled.click();
      });
      DomTestController.dispatchKey(softDisabled, "Enter");
      DomTestController.dispatchKey(softDisabled, " ");
      assert.equal(disabledPressCount, 0);

      const link = tree.getByTestId("link-external");
      assert.equal(link.tagName, "A");
      assert.equal(link.getAttribute("href"), "https://example.com");
      assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    } finally {
      tree.unmount();
    }
  });

  await it("handles TextInputPrimitive single-line, secureTextEntry, multiline, and onSubmit", () => {
    let submittedValue = "";
    let changedValue = "";

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(TextInputPrimitive, {
          testId: "input-single",
          value: "hello",
          ariaLabel: "Greeting",
          ariaInvalid: true,
          ariaRequired: true,
          onChangeText: (val: string) => {
            changedValue = val;
          },
          onSubmit: (val: string) => {
            submittedValue = val;
          },
        }),
        createElement(TextInputPrimitive, { testId: "input-password", secureTextEntry: true }),
        createElement(TextInputPrimitive, { testId: "input-multi", multiline: true, rows: 4 }),
      ),
    );

    try {
      const input = tree.getByTestId("input-single");
      assert.equal(input.tagName, "INPUT");
      assert.equal(input.getAttribute("aria-invalid"), "true");
      assert.equal(input.getAttribute("aria-required"), "true");

      DomTestController.dispatchKey(input, "Enter");
      assert.equal(submittedValue, "hello");
      assert.equal(changedValue, "");

      const password = tree.getByTestId("input-password");
      assert.equal(password.getAttribute("type"), "password");

      const multi = tree.getByTestId("input-multi");
      assert.equal(multi.tagName, "TEXTAREA");
      assert.equal(multi.getAttribute("rows"), "4");
    } finally {
      tree.unmount();
    }
  });

  await it("renders ScrollViewPrimitive, SafeAreaPrimitive, MeasuredView, and VectorCanvas", () => {
    let measuredCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        SafeAreaPrimitive,
        { testId: "safe-area", edges: ["top", "bottom"] },
        createElement(
          ScrollViewPrimitive,
          { testId: "scroller", horizontal: true, contentStyle: { display: "flex", gap: 8 } },
          createElement(
            MeasuredView,
            {
              testId: "measured",
              onMeasure: () => {
                measuredCount += 1;
              },
            },
            createElement(VectorCanvas, {
              testId: "canvas",
              width: 48,
              height: 24,
              ariaLabel: "Sparkline",
              paths: [{ d: "M0 12 L24 4 L48 20", stroke: "#2563EB", strokeWidth: 2 }],
            }),
          ),
        ),
      ),
    );

    try {
      const scroller = tree.getByTestId("scroller");
      assert.equal(scroller.style.overflowX, "auto");
      assert.equal(scroller.style.overflowY, "hidden");

      assert.ok(measuredCount >= 1);

      const canvas = tree.getByTestId("canvas");
      assert.equal(canvas.tagName.toLowerCase(), "svg");
      assert.equal(canvas.getAttribute("viewBox"), "0 0 48 24");
      assert.equal(canvas.querySelectorAll("path").length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders PortalPrimitive into document.body, supports disabled inline and visible=false", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        { testId: "host" },
        createElement(
          PortalPrimitive,
          null,
          createElement(Box, { testId: "portaled" }, "In Portal"),
        ),
        createElement(
          PortalPrimitive,
          { disabled: true },
          createElement(Box, { testId: "inline-portal" }, "Inline"),
        ),
        createElement(
          PortalPrimitive,
          { visible: false },
          createElement(Box, { testId: "hidden-portal" }, "Hidden"),
        ),
      ),
    );

    try {
      const host = tree.getByTestId("host");
      const portaled = document.querySelector('[data-testid="portaled"]');
      assert.ok(portaled !== null);
      assert.equal(host.contains(portaled), false);
      assert.equal(document.body.contains(portaled), true);

      const inlinePortal = tree.getByTestId("inline-portal");
      assert.equal(host.contains(inlinePortal), true);

      const hidden = document.querySelector('[data-testid="hidden-portal"]');
      assert.equal(hidden, null);
    } finally {
      tree.unmount();
    }
  });

  await it("manages focus with FocusScopePrimitive autoFocus, Escape, and Tab trap", () => {
    let escaped = false;

    const tree = DomTestController.renderWeb(
      createElement(
        FocusScopePrimitive,
        {
          testId: "scope",
          trapped: true,
          autoFocus: true,
          onEscapeKeyDown: () => {
            escaped = true;
          },
        },
        createElement(PressablePrimitive, { testId: "first-btn" }, "First"),
        createElement(PressablePrimitive, { testId: "second-btn" }, "Second"),
      ),
    );

    try {
      const first = tree.getByTestId("first-btn");
      const second = tree.getByTestId("second-btn");
      assert.equal(document.activeElement, first);

      second.focus();
      assert.equal(document.activeElement, second);

      DomTestController.dispatchKey(second, "Tab");
      assert.equal(document.activeElement, first);

      DomTestController.dispatchKey(first, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, second);

      DomTestController.dispatchKey(second, "Escape");
      assert.equal(escaped, true);
    } finally {
      tree.unmount();
    }
  });

  await it("renders all 57 StructuralIcon paths and supports custom IconAdapter", () => {
    assert.equal(Object.keys(structuralIconPaths).length, 57);

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        ...ALL_ICON_NAMES.map((iconName) =>
          createElement(StructuralIcon, {
            key: iconName,
            name: iconName,
            testId: `icon-${iconName}`,
          }),
        ),
      ),
    );

    try {
      for (const iconName of ALL_ICON_NAMES) {
        const el = tree.getByTestId(`icon-${iconName}`);
        assert.equal(el.tagName.toLowerCase(), "svg");
        assert.equal(el.getAttribute("data-vx-icon"), iconName);
        assert.equal(el.getAttribute("aria-hidden"), "true");
        const path = el.querySelector("path");
        assert.ok(path !== null);
        assert.equal(path.getAttribute("d"), structuralIconPaths[iconName]);
      }
    } finally {
      tree.unmount();
    }

    const customAdapter: IconAdapter = {
      renderIcon: ({ name, size, testId }) =>
        createElement(
          "span",
          { "data-testid": testId, "data-custom-icon": name, "data-size": String(size) },
          name,
        ),
    };

    const customTree = DomTestController.renderWeb(
      createElement(
        IconAdapterContext,
        { value: customAdapter },
        createElement(StructuralIcon, { name: "search", size: 24, testId: "adapted-icon" }),
      ),
    );

    try {
      const adapted = customTree.getByTestId("adapted-icon");
      assert.equal(adapted.tagName, "SPAN");
      assert.equal(adapted.getAttribute("data-custom-icon"), "search");
      assert.equal(adapted.getAttribute("data-size"), "24");
    } finally {
      customTree.unmount();
    }
  });

  await it("renders MediaPrimitive with semantic alt and decorative mode", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(MediaPrimitive, {
          src: "https://example.com/photo.jpg",
          alt: "Mountain landscape",
          width: 320,
          height: 180,
          objectFit: "cover",
          testId: "media-semantic",
        }),
        createElement(MediaPrimitive, {
          src: "https://example.com/pattern.png",
          alt: "Ignored",
          decorative: true,
          testId: "media-decorative",
        }),
      ),
    );

    try {
      const semantic = tree.getByTestId("media-semantic");
      assert.equal(semantic.tagName, "IMG");
      assert.equal(semantic.getAttribute("alt"), "Mountain landscape");
      assert.equal(semantic.style.objectFit, "cover");

      const decorative = tree.getByTestId("media-decorative");
      assert.equal(decorative.getAttribute("alt"), "");
      assert.equal(decorative.getAttribute("aria-hidden"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("supports useViewport, useKeyboardHeight, useClipboard, and useOutsidePress hooks", () => {
    let outsideCount = 0;

    function useHookHarness(): ReactElement {
      const viewport = useViewport();
      const keyboardHeight = useKeyboardHeight();
      const { copied } = useClipboard();
      const boxRef = useRef<unknown>(null);

      useOutsidePress(boxRef, () => {
        outsideCount += 1;
      });

      return createElement(
        Box,
        null,
        createElement(
          Box,
          { ref: boxRef, testId: "inside-box" },
          `${String(viewport.width)}x${String(viewport.height)}|kb:${String(keyboardHeight)}|copied:${String(copied)}`,
        ),
        createElement(Box, { testId: "outside-box" }, "Outside"),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useHookHarness));

    try {
      const inside = tree.getByTestId("inside-box");
      assert.ok(inside.textContent.includes("|kb:0|copied:false"));

      DomTestController.dispatchPointer(inside, "pointerdown");
      assert.equal(outsideCount, 0);

      const outside = tree.getByTestId("outside-box");
      DomTestController.dispatchPointer(outside, "pointerdown");
      assert.equal(outsideCount, 1);
    } finally {
      tree.unmount();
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

  await it("normalizes numeric TextPrimitive lineHeight > 4 to px and sets WebkitBoxOrient for multiline truncation", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          TextPrimitive,
          { style: { lineHeight: 24 }, testId: "px-lh" },
          "Pixel line height",
        ),
        createElement(
          TextPrimitive,
          { style: { lineHeight: 1.5 }, testId: "unitless-lh" },
          "Unitless line height",
        ),
        createElement(
          TextPrimitive,
          { numberOfLines: 2, testId: "multiline-clamp" },
          "Multiline clamped text",
        ),
      ),
    );

    try {
      const pxEl = tree.getByTestId("px-lh");
      assert.equal(pxEl.style.lineHeight, "24px");

      const unitlessEl = tree.getByTestId("unitless-lh");
      assert.equal(unitlessEl.style.lineHeight, "1.5");
    } finally {
      tree.unmount();
    }

    const ssrHtml = DomTestController.renderSsr(
      createElement(
        TextPrimitive,
        { numberOfLines: 2, style: { lineHeight: 24 } },
        "Multiline clamped text",
      ),
    );
    assert.ok(ssrHtml.includes("line-height:24px"));
    assert.ok(ssrHtml.includes("-webkit-box-orient:vertical"));
    assert.ok(ssrHtml.includes("-webkit-line-clamp:2"));
  });

  await it("reads IconDefaultsContext in StructuralIcon with opticalWeightMatch and explicit prop overrides", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        IconDefaultsContext,
        { value: { defaultSize: 24, strokeWidth: 2, lineCap: "square", opticalWeightMatch: true } },
        createElement(StructuralIcon, { name: "check", testId: "icon-from-ctx" }),
        createElement(StructuralIcon, { name: "check", size: 36, testId: "icon-scaled" }),
        createElement(StructuralIcon, {
          name: "check",
          size: 32,
          strokeWidth: 2.5,
          testId: "icon-override",
        }),
      ),
    );

    try {
      const fromCtx = tree.getByTestId("icon-from-ctx");
      assert.equal(fromCtx.getAttribute("width"), "24");
      assert.equal(fromCtx.getAttribute("height"), "24");
      assert.equal(fromCtx.getAttribute("stroke-linecap"), "square");
      assert.equal(fromCtx.getAttribute("stroke-linejoin"), "miter");
      assert.equal(Number(fromCtx.getAttribute("stroke-width")), 2);

      const scaled = tree.getByTestId("icon-scaled");
      const scaledStroke = Number(scaled.getAttribute("stroke-width"));
      assert.ok(scaledStroke < 2 && scaledStroke >= 1);

      const override = tree.getByTestId("icon-override");
      assert.equal(override.getAttribute("width"), "32");
      assert.equal(override.getAttribute("stroke-width"), "2.5");
    } finally {
      tree.unmount();
    }
  });

  await it("handles document-level Escape in FocusScopePrimitive when focus is outside container", () => {
    let escapeCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(PressablePrimitive, { testId: "outside-btn" }, "Outside"),
        createElement(
          FocusScopePrimitive,
          {
            testId: "doc-escape-scope",
            trapped: true,
            onEscapeKeyDown: () => {
              escapeCount += 1;
            },
          },
          createElement(PressablePrimitive, { testId: "inside-btn" }, "Inside"),
        ),
      ),
    );

    try {
      const outside = tree.getByTestId("outside-btn");
      outside.focus();
      DomTestController.dispatchKey(outside, "Escape");
      assert.equal(escapeCount, 1);

      const inside = tree.getByTestId("inside-btn");
      inside.focus();
      DomTestController.dispatchKey(inside, "Escape");
      assert.equal(escapeCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("applies scrollbar styles on ScrollViewPrimitive and handles PressablePrimitive pointer cancel/leave", () => {
    let pressOutCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          ScrollViewPrimitive,
          { scrollbar: "overlay-thin", testId: "scroll-thin" },
          "Thin",
        ),
        createElement(
          ScrollViewPrimitive,
          { scrollbar: "hidden", testId: "scroll-hidden" },
          "Hidden",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "press-cancel-btn",
            onPressOut: () => {
              pressOutCount += 1;
            },
          },
          "Press",
        ),
      ),
    );

    try {
      assert.equal(tree.getByTestId("scroll-thin").style.scrollbarWidth, "thin");
      assert.equal(tree.getByTestId("scroll-hidden").style.scrollbarWidth, "none");

      const btn = tree.getByTestId("press-cancel-btn");
      assert.equal(btn.getAttribute("data-vx-pressable"), "true");
      assert.equal(btn.style.outlineStyle, "");

      DomTestController.dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointerout", { bubbles: true }));
      });
      assert.equal(pressOutCount, 1);

      DomTestController.dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointercancel", { bubbles: true }));
      });
      assert.equal(pressOutCount, 2);
    } finally {
      tree.unmount();
    }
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

  await it("supports multi-ref exclusion zones in useOutsidePress", () => {
    let outsideCount = 0;

    function useMultiRefHarness(): ReactElement {
      const triggerRef = useRef<unknown>(null);
      const panelRef = useRef<unknown>(null);

      useOutsidePress([triggerRef, panelRef], () => {
        outsideCount += 1;
      });

      return createElement(
        Box,
        null,
        createElement(Box, { ref: triggerRef, testId: "multi-trigger" }, "Trigger"),
        createElement(Box, { ref: panelRef, testId: "multi-panel" }, "Panel"),
        createElement(Box, { testId: "multi-outside" }, "Outside"),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useMultiRefHarness));

    try {
      DomTestController.dispatchPointer(tree.getByTestId("multi-trigger"), "pointerdown");
      assert.equal(outsideCount, 0);

      DomTestController.dispatchPointer(tree.getByTestId("multi-panel"), "pointerdown");
      assert.equal(outsideCount, 0);

      DomTestController.dispatchPointer(tree.getByTestId("multi-outside"), "pointerdown");
      assert.equal(outsideCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders AudioPrimitive, VideoPrimitive, FilePickerPrimitive, and checks isApplePlatform", () => {
    assert.equal(typeof PlatformDetectorController.isApplePlatform(), "boolean");

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {
          testId: "aria-extra-box",
          ariaLevel: 2,
          ariaPosInSet: 1,
          ariaSetSize: 3,
          ariaSort: "ascending",
        },
        createElement(AudioPrimitive, { src: "https://example.com/audio.mp3", testId: "audio-el" }),
        createElement(VideoPrimitive, {
          src: "https://example.com/video.mp4",
          poster: "https://example.com/poster.jpg",
          captionsSrc: "https://example.com/captions.vtt",
          testId: "video-el",
        }),
        createElement(
          FilePickerPrimitive,
          { accept: "image/*", multiple: true, testId: "picker-el" },
          "Drop files",
        ),
      ),
    );

    try {
      const box = tree.getByTestId("aria-extra-box");
      assert.equal(box.getAttribute("aria-level"), "2");
      assert.equal(box.getAttribute("aria-posinset"), "1");
      assert.equal(box.getAttribute("aria-setsize"), "3");
      assert.equal(box.getAttribute("aria-sort"), "ascending");

      const audio = tree.getByTestId("audio-el");
      assert.equal(audio.tagName, "AUDIO");

      const video = tree.getByTestId("video-el");
      assert.equal(video.tagName, "VIDEO");
      assert.equal(video.querySelectorAll("track").length, 1);

      const picker = tree.getByTestId("picker-el");
      const input = picker.querySelector('input[type="file"]');
      assert.ok(input !== null);
      assert.equal(input.getAttribute("accept"), "image/*");
    } finally {
      tree.unmount();
    }
  });

  await it("forwards strokeDasharray, strokeDashoffset, transition, animation, and transformOrigin in VectorCanvas", () => {
    const tree = DomTestController.renderWeb(
      createElement(VectorCanvas, {
        testId: "animated-canvas",
        width: 100,
        height: 100,
        paths: [
          {
            d: "M10 10 L90 90",
            stroke: "#2563EB",
            strokeWidth: 4,
            strokeDasharray: "120 40",
            strokeDashoffset: 30,
            transition: "stroke-dashoffset 200ms ease",
            animation: "vx-dash 1s linear infinite",
            transformOrigin: "50% 50%",
          },
          { d: "M0 0 L10 10", stroke: "#000000", strokeDasharray: 12 },
        ],
      }),
    );

    try {
      const canvas = tree.getByTestId("animated-canvas");
      const paths = canvas.querySelectorAll("path");
      assert.equal(paths.length, 2);

      const first = paths[0];
      assert.ok(first !== undefined);
      assert.equal(first.getAttribute("stroke-dasharray"), "120 40");
      assert.equal(first.getAttribute("stroke-dashoffset"), "30");
      assert.equal(first.style.transition, "stroke-dashoffset 200ms ease");
      assert.equal(first.style.animation, "vx-dash 1s linear infinite");
      assert.equal(first.style.transformOrigin, "50% 50%");

      const second = paths[1];
      assert.ok(second !== undefined);
      assert.equal(second.getAttribute("stroke-dasharray"), "12");
      assert.equal(second.getAttribute("style"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("strips web-only animation, perspective, and clip-path keys in normalizeNativeViewStyle", () => {
    const { viewStyle } = NativeStyleNormalizerController.normalizeViewStyle({
      width: 120,
      transformOrigin: "center top",
      perspective: "800px",
      willChange: "transform, opacity",
      backgroundPosition: "center center",
      clipPath: "inset(0 round 8px)",
      scrollBehavior: "smooth",
      animationDelay: "150ms",
      animationFillMode: "forwards",
    });

    assert.equal(viewStyle.width, 120);
    assert.equal(viewStyle.transformOrigin, undefined);
    assert.equal(viewStyle.perspective, undefined);
    assert.equal(viewStyle.willChange, undefined);
    assert.equal(viewStyle.backgroundPosition, undefined);
    assert.equal(viewStyle.clipPath, undefined);
    assert.equal(viewStyle.scrollBehavior, undefined);
    assert.equal(viewStyle.animationDelay, undefined);
    assert.equal(viewStyle.animationFillMode, undefined);
  });

  await it("scopes PortalPrimitive with VolouxProvider tokens, attributes, dir, and getElementById", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "liquid-glass", layout: { direction: "rtl", scrollbar: "hidden" } },
          scheme: "dark",
        },
        createElement(Box, { id: "vx-custom-portal-root" }),
        createElement(
          PortalPrimitive,
          null,
          createElement(Box, { testId: "scoped-portal-child" }, "Scoped"),
        ),
      ),
    );

    try {
      const child = document.querySelector('[data-testid="scoped-portal-child"]');
      assert.ok(child !== null);
      assert.equal(document.body.contains(child), true);
      const wrapper = child.parentElement;
      assert.ok(wrapper !== null);
      assert.equal(wrapper.getAttribute("data-vx-portal"), "true");
      assert.equal(wrapper.getAttribute("data-vx-preset"), "liquid-glass");
      assert.equal(wrapper.getAttribute("data-vx-scheme"), "dark");
      assert.equal(wrapper.getAttribute("data-vx-scrollbar"), "hidden");
      assert.equal(wrapper.getAttribute("dir"), "rtl");
      assert.ok(wrapper.style.getPropertyValue("--vx-canvas").length > 0);
      assert.equal(wrapper.style.transform, "");
      assert.equal(wrapper.style.filter, "");

      tree.rerender(
        createElement(
          VolouxProvider,
          {
            config: { preset: "liquid-glass", layout: { direction: "rtl", scrollbar: "hidden" } },
            scheme: "dark",
          },
          createElement(Box, { id: "vx-custom-portal-root" }),
          createElement(
            PortalPrimitive,
            { containerId: "vx-custom-portal-root" },
            createElement(Box, { testId: "scoped-portal-child" }, "Scoped"),
          ),
        ),
      );

      const customTarget = document.getElementById("vx-custom-portal-root");
      const movedChild = document.querySelector('[data-testid="scoped-portal-child"]');
      assert.ok(customTarget !== null);
      assert.ok(movedChild !== null);
      assert.equal(customTarget.contains(movedChild), true);
    } finally {
      tree.unmount();
    }
  });

  await it("closes only top-most nested FocusScopePrimitive on Escape and pulls stray Tab focus", () => {
    let outerEscapes = 0;
    let innerEscapes = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(PressablePrimitive, { testId: "stray-outside" }, "Outside"),
        createElement(
          FocusScopePrimitive,
          {
            testId: "outer-scope",
            trapped: true,
            onEscapeKeyDown: () => {
              outerEscapes += 1;
            },
          },
          createElement(PressablePrimitive, { testId: "outer-btn" }, "Outer"),
          createElement(
            FocusScopePrimitive,
            {
              testId: "inner-scope",
              trapped: true,
              autoFocus: true,
              onEscapeKeyDown: () => {
                innerEscapes += 1;
              },
            },
            createElement("input", { type: "hidden", value: "secret" }),
            createElement(
              "div",
              { "aria-hidden": "true" },
              createElement("button", { type: "button" }, "Hidden btn"),
            ),
            createElement(PressablePrimitive, { testId: "inner-btn" }, "Inner"),
          ),
        ),
      ),
    );

    try {
      const innerBtn = tree.getByTestId("inner-btn");
      assert.equal(document.activeElement, innerBtn);

      DomTestController.dispatchKey(innerBtn, "Escape");
      assert.equal(innerEscapes, 1);
      assert.equal(outerEscapes, 0);

      const outsideBtn = tree.getByTestId("stray-outside");
      outsideBtn.focus();
      assert.equal(document.activeElement, outsideBtn);

      DomTestController.dispatchKey(outsideBtn, "Tab");
      assert.equal(document.activeElement, innerBtn);
    } finally {
      tree.unmount();
    }
  });

  await it("emits data-vx-pressable on PressablePrimitive unless outline or suppressDefaultFocusRing is set", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(PressablePrimitive, { testId: "p-default" }, "Default"),
        createElement(
          PressablePrimitive,
          { testId: "p-suppressed", suppressDefaultFocusRing: true },
          "Suppressed",
        ),
        createElement(
          PressablePrimitive,
          { testId: "p-custom-outline", style: { outline: "2px solid red" } },
          "Custom",
        ),
      ),
    );

    try {
      const pDefault = tree.getByTestId("p-default");
      assert.equal(pDefault.getAttribute("data-vx-pressable"), "true");

      const pSuppressed = tree.getByTestId("p-suppressed");
      assert.equal(pSuppressed.getAttribute("data-vx-pressable"), null);
      assert.equal(pSuppressed.style.outlineStyle, "none");

      const pCustom = tree.getByTestId("p-custom-outline");
      assert.equal(pCustom.getAttribute("data-vx-pressable"), null);
    } finally {
      tree.unmount();
    }
  });

  await it("merges partial IconDefaultsContext over VolouxProvider preset icons and forwards lineCap", () => {
    let capturedLineCap: "round" | "square" | undefined;
    const adapter: IconAdapter = {
      renderIcon: ({ name, lineCap, testId }) => {
        capturedLineCap = lineCap;
        return createElement("span", { "data-testid": testId, "data-linecap": lineCap }, name);
      },
    };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { icons: { strokeWidth: 1.75, lineCap: "square", defaultSize: 20 } } },
        createElement(
          IconDefaultsContext,
          { value: { defaultSize: 24 } },
          createElement(StructuralIcon, { name: "check", testId: "merged-svg" }),
          createElement(
            IconAdapterContext,
            { value: adapter },
            createElement(StructuralIcon, { name: "check", testId: "merged-adapted" }),
          ),
        ),
      ),
    );

    try {
      const mergedSvg = tree.getByTestId("merged-svg");
      assert.equal(mergedSvg.getAttribute("width"), "24");
      assert.equal(mergedSvg.getAttribute("stroke-width"), "1.75");
      assert.equal(mergedSvg.getAttribute("stroke-linecap"), "square");

      const adapted = tree.getByTestId("merged-adapted");
      assert.equal(adapted.getAttribute("data-linecap"), "square");
      assert.equal(capturedLineCap, "square");
    } finally {
      tree.unmount();
    }
  });

  await it("guards TextInputPrimitive onSubmit, forwards ariaLabelledBy, and handles inline TextPrimitive truncation, ScrollView, Box, and native sanitizer", () => {
    let submits = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { scrollbar: "overlay-thin" } } },
        createElement(TextInputPrimitive, {
          testId: "ti-readonly",
          value: "abc",
          readOnly: true,
          ariaLabelledBy: "lbl-1",
          onSubmit: () => {
            submits += 1;
          },
        }),
        createElement(
          TextPrimitive,
          { numberOfLines: 1, testId: "inline-trunc" },
          "Truncated span",
        ),
        createElement(ScrollViewPrimitive, { testId: "ctx-scroll" }, "Scrollable"),
        createElement(Box, { testId: "orient-box", ariaOrientation: "horizontal" }, "Box"),
      ),
    );

    try {
      const input = tree.getByTestId("ti-readonly");
      assert.equal(input.getAttribute("aria-labelledby"), "lbl-1");
      DomTestController.dispatchKey(input, "Enter");
      assert.equal(submits, 0);

      const inlineTrunc = tree.getByTestId("inline-trunc");
      assert.equal(inlineTrunc.style.display, "inline-block");
      assert.equal(inlineTrunc.style.maxWidth, "100%");

      const scroller = tree.getByTestId("ctx-scroll");
      assert.equal(scroller.getAttribute("data-vx-scrollbar"), "overlay-thin");
      assert.equal(scroller.getAttribute("tabindex"), "0");

      const orientBox = tree.getByTestId("orient-box");
      assert.equal(orientBox.getAttribute("aria-orientation"), "horizontal");
    } finally {
      tree.unmount();
    }

    const { viewStyle, extractedTextStyle } = NativeStyleNormalizerController.normalizeViewStyle({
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

    assert.equal(viewStyle.width, undefined);
    assert.equal(viewStyle.height, undefined);
    assert.equal(viewStyle.minHeight, undefined);
    assert.equal(viewStyle.borderTopStyle, undefined);
    assert.equal(viewStyle.borderInlineEndStyle, undefined);
    assert.equal(viewStyle.verticalAlign, undefined);
    assert.equal(viewStyle.animationPlayState, undefined);
    assert.equal(viewStyle.backgroundRepeat, undefined);
    assert.equal(extractedTextStyle.color, undefined);
  });

  await it("normalizes numeric lineHeight > 4 on Box and PressablePrimitive, resets button UA styles, sets VectorCanvas transformBox, and strips new web-only keys", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(Box, { style: { lineHeight: 22 }, testId: "box-lh-px" }, "Box px"),
        createElement(Box, { style: { lineHeight: 1.4 }, testId: "box-lh-unitless" }, "Box ratio"),
        createElement(
          PressablePrimitive,
          { style: { lineHeight: 21, padding: 8 }, testId: "press-lh-px" },
          "Press",
        ),
        createElement(VectorCanvas, {
          testId: "vec-origin",
          width: 24,
          height: 24,
          paths: [
            { d: "M4 12h16", stroke: "#000", transformOrigin: "50% 50%" },
            { d: "M12 4v16", stroke: "#000" },
          ],
        }),
      ),
    );

    try {
      const boxPx = tree.getByTestId("box-lh-px");
      assert.equal(boxPx.style.lineHeight, "22px");

      const boxRatio = tree.getByTestId("box-lh-unitless");
      assert.equal(boxRatio.style.lineHeight, "1.4");

      const press = tree.getByTestId("press-lh-px");
      assert.equal(press.style.lineHeight, "21px");
      assert.equal(press.style.appearance, "none");
      assert.equal(press.style.margin, "0px");
      assert.equal(press.style.padding, "8px");

      const vec = tree.getByTestId("vec-origin");
      const paths = vec.querySelectorAll("path");
      assert.equal(paths.length, 2);
      const firstPath = paths.item(0);
      const secondPath = paths.item(1);
      assert.ok(firstPath instanceof SVGElement);
      assert.ok(secondPath instanceof SVGElement);
      assert.equal(firstPath.style.transformOrigin, "50% 50%");
      assert.equal(firstPath.style.transformBox, "fill-box");
      assert.equal(secondPath.style.transformBox, "");
    } finally {
      tree.unmount();
    }

    const { viewStyle } = NativeStyleNormalizerController.normalizeViewStyle({
      maskImage: "linear-gradient(black, transparent)",
      WebkitMaskImage: "linear-gradient(black, transparent)",
      resize: "vertical",
      textWrap: "balance",
      boxDecorationBreak: "clone",
    });
    assert.equal(viewStyle.maskImage, undefined);
    assert.equal(viewStyle.WebkitMaskImage, undefined);
    assert.equal(viewStyle.resize, undefined);
    assert.equal(viewStyle.textWrap, undefined);
    assert.equal(viewStyle.boxDecorationBreak, undefined);
  });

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
    for (const legacyName of ALL_ICON_NAMES) {
      const mapped = structuralToBootstrapIconMap[legacyName];
      assert.equal(IconRegistryController.isBootstrapIconName(mapped), true);
    }
  });

  await it("renders special converted Bootstrap Icons with accurate fillRule and fillOpacity", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(Icon, { name: "align-bottom", testId: "bi-align-bottom" }),
        createElement(Icon, { name: "align-top", testId: "bi-align-top" }),
        createElement(Icon, { name: "circle-fill", testId: "bi-circle-fill" }),
        createElement(Icon, { name: "dice-1", testId: "bi-dice-1" }),
        createElement(Icon, { name: "opencollective", testId: "bi-opencollective" }),
        createElement(Icon, { name: "activity", testId: "bi-activity" }),
      ),
    );

    try {
      const alignBottomPaths = tree.getByTestId("bi-align-bottom").querySelectorAll("path");
      assert.equal(alignBottomPaths.length, 2);
      assert.equal(
        alignBottomPaths.item(0).getAttribute("d"),
        "M7 1h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1",
      );

      const alignTopPaths = tree.getByTestId("bi-align-top").querySelectorAll("path");
      assert.equal(alignTopPaths.length, 2);
      assert.equal(
        alignTopPaths.item(0).getAttribute("d"),
        "M7 3h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1",
      );

      const circleFillPaths = tree.getByTestId("bi-circle-fill").querySelectorAll("path");
      assert.equal(circleFillPaths.length, 1);
      assert.equal(circleFillPaths.item(0).getAttribute("d"), "M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0");

      const dice1Paths = tree.getByTestId("bi-dice-1").querySelectorAll("path");
      assert.equal(dice1Paths.length, 2);
      assert.equal(
        dice1Paths.item(0).getAttribute("d"),
        "M9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0",
      );

      const ocPaths = tree.getByTestId("bi-opencollective").querySelectorAll("path");
      assert.equal(ocPaths.length, 2);
      assert.equal(ocPaths.item(0).getAttribute("fill-opacity"), "0.4");
      assert.equal(ocPaths.item(1).getAttribute("fill-opacity"), null);

      const activityPaths = tree.getByTestId("bi-activity").querySelectorAll("path");
      assert.equal(activityPaths.length, 1);
      assert.equal(activityPaths.item(0).getAttribute("fill-rule"), "evenodd");
    } finally {
      tree.unmount();
    }
  });

  await it("renders Icon sizes, tones, transforms, RTL mirroring, spin, accessibility, and IconAdapterContext", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { direction: "rtl" } } },
        createElement(Icon, { name: "alarm", size: "xs", testId: "ic-xs" }),
        createElement(Icon, { name: "alarm", size: "sm", testId: "ic-sm" }),
        createElement(Icon, { name: "alarm", size: "md", testId: "ic-md" }),
        createElement(Icon, { name: "alarm", size: "lg", testId: "ic-lg" }),
        createElement(Icon, { name: "alarm", size: "xl", testId: "ic-xl" }),
        createElement(Icon, { name: "alarm", size: 32, color: "#123456", testId: "ic-num" }),
        createElement(Icon, { name: "heart-fill", tone: "danger", testId: "ic-tone-danger" }),
        createElement(Icon, { name: "heart-fill", tone: "neutral", testId: "ic-tone-neutral" }),
        createElement(Icon, {
          name: "arrow-right",
          rotate: 90,
          flip: "vertical",
          mirrorInRtl: true,
          testId: "ic-transform",
        }),
        createElement(Icon, {
          name: "arrow-clockwise",
          spin: true,
          ariaLabel: "Loading",
          testId: "ic-spin",
        }),
      ),
    );

    try {
      const xs = tree.getByTestId("ic-xs");
      assert.equal(xs.tagName.toLowerCase(), "svg");
      assert.equal(xs.getAttribute("viewBox"), "0 0 16 16");
      assert.equal(xs.getAttribute("data-vx-icon"), "alarm");
      assert.equal(xs.getAttribute("data-vx-icon-set"), "bootstrap");
      assert.equal(xs.getAttribute("aria-hidden"), "true");
      assert.equal(xs.getAttribute("focusable"), "false");
      assert.equal(xs.getAttribute("width"), "12");
      assert.equal(xs.getAttribute("height"), "12");
      assert.equal(tree.getByTestId("ic-sm").getAttribute("width"), "14");
      assert.equal(tree.getByTestId("ic-md").getAttribute("width"), "16");
      assert.equal(tree.getByTestId("ic-lg").getAttribute("width"), "20");
      assert.equal(tree.getByTestId("ic-xl").getAttribute("width"), "24");

      const num = tree.getByTestId("ic-num");
      assert.equal(num.getAttribute("width"), "32");
      assert.equal(num.getAttribute("fill"), "#123456");

      const dangerFill = tree.getByTestId("ic-tone-danger").getAttribute("fill");
      const neutralFill = tree.getByTestId("ic-tone-neutral").getAttribute("fill");
      assert.ok(dangerFill !== null && dangerFill !== "currentColor");
      assert.ok(neutralFill !== null && neutralFill !== "currentColor");
      assert.notEqual(dangerFill, neutralFill);

      const transformed = tree.getByTestId("ic-transform");
      assert.equal(transformed.style.transform, "rotate(90deg) scale(-1, -1)");

      const spinning = tree.getByTestId("ic-spin");
      assert.equal(spinning.getAttribute("role"), "img");
      assert.equal(spinning.getAttribute("aria-label"), "Loading");
      assert.equal(spinning.getAttribute("aria-hidden"), null);
      assert.equal(spinning.style.animation, "vx-spin 1s linear infinite");
    } finally {
      tree.unmount();
    }

    const reducedTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { motion: { reducedMotion: "instant" } } },
        createElement(Icon, { name: "arrow-clockwise", spin: true, testId: "ic-reduced-spin" }),
      ),
    );
    try {
      assert.equal(reducedTree.getByTestId("ic-reduced-spin").style.animation, "");
    } finally {
      reducedTree.unmount();
    }

    const customAdapter: IconAdapter = {
      renderIcon: ({ name, size, color, testId }) =>
        createElement(
          "span",
          {
            "data-testid": testId,
            "data-icon-name": name,
            "data-icon-size": String(size),
            "data-icon-color": color,
          },
          name,
        ),
    };

    const adaptedTree = DomTestController.renderWeb(
      createElement(
        IconAdapterContext,
        { value: customAdapter },
        createElement(Icon, {
          name: "rocket-takeoff",
          size: "lg",
          color: "#ff0000",
          testId: "ic-adapted",
        }),
      ),
    );
    try {
      const adapted = adaptedTree.getByTestId("ic-adapted");
      assert.equal(adapted.tagName, "SPAN");
      assert.equal(adapted.getAttribute("data-icon-name"), "rocket-takeoff");
      assert.equal(adapted.getAttribute("data-icon-size"), "20");
      assert.equal(adapted.getAttribute("data-icon-color"), "#ff0000");
    } finally {
      adaptedTree.unmount();
    }
  });

  await it("keeps the focus trap closed when the scope starts or ends with roving tabindex=-1 items", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        FocusScopePrimitive,
        { testId: "roving-scope", trapped: true, autoFocus: true },
        createElement(PressablePrimitive, { testId: "roving-lead", tabIndex: -1 }, "Lead"),
        createElement(PressablePrimitive, { testId: "stop-a" }, "A"),
        createElement(PressablePrimitive, { testId: "stop-b", tabIndex: 0 }, "B"),
        createElement(PressablePrimitive, { testId: "roving-tail", tabIndex: -1 }, "Tail"),
      ),
    );

    try {
      const lead = tree.getByTestId("roving-lead");
      const stopA = tree.getByTestId("stop-a");
      const stopB = tree.getByTestId("stop-b");
      const rovingTail = tree.getByTestId("roving-tail");

      // autoFocus lands on the first tab stop, not on the skipped roving item before it
      assert.equal(document.activeElement, stopA);

      // B is the last tab stop even though a tabindex=-1 button follows it: Tab must wrap
      // instead of being left to the browser, which would move focus out of the trap
      stopB.focus();
      DomTestController.dispatchKey(stopB, "Tab");
      assert.equal(document.activeElement, stopA);

      // A is the first tab stop even though a tabindex=-1 button precedes it
      DomTestController.dispatchKey(stopA, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, stopB);

      // Focus parked on a roving item past the last stop / before the first stop also wraps
      rovingTail.focus();
      DomTestController.dispatchKey(rovingTail, "Tab");
      assert.equal(document.activeElement, stopA);
      lead.focus();
      DomTestController.dispatchKey(lead, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, stopB);

      // Between two stops the browser's own Tab order is left alone
      let midTabPrevented = true;
      act(() => {
        const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        stopA.focus();
        stopA.dispatchEvent(event);
        midTabPrevented = event.defaultPrevented;
      });
      assert.equal(midTabPrevented, false);
      assert.equal(document.activeElement, stopA);
    } finally {
      tree.unmount();
    }
  });

  await it("ignores non-primary buttons, held Space, and IME-confirm Enter, and leaves submit buttons to native activation", () => {
    let pressIns = 0;
    let presses = 0;
    let submitPresses = 0;
    let submits = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "press-guard",
            onPressIn: () => {
              pressIns += 1;
            },
            onPress: () => {
              presses += 1;
            },
          },
          "Guarded",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "press-submit",
            type: "submit",
            onPress: () => {
              submitPresses += 1;
            },
          },
          "Send",
        ),
        createElement(TextInputPrimitive, {
          testId: "ime-input",
          defaultValue: "kana",
          onSubmit: () => {
            submits += 1;
          },
        }),
      ),
    );

    try {
      const guard = tree.getByTestId("press-guard");

      // Right click: no press state, so no stuck pressed style and no long-press under the menu
      act(() => {
        guard.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 }),
        );
      });
      assert.equal(pressIns, 0);
      DomTestController.dispatchPointer(guard, "pointerdown");
      assert.equal(pressIns, 1);
      DomTestController.dispatchPointer(guard, "pointerup");

      // Held Space auto-repeats keydown; it activates once, like a native button
      DomTestController.dispatchKey(guard, " ");
      assert.equal(presses, 1);
      act(() => {
        guard.dispatchEvent(
          new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true, repeat: true }),
        );
      });
      assert.equal(presses, 1);

      // Space on a submit button is not cancelled, so the browser still raises the click that
      // submits the form; onPress runs from that click, exactly once
      const submit = tree.getByTestId("press-submit");
      let spacePrevented = true;
      act(() => {
        const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
        submit.dispatchEvent(event);
        spacePrevented = event.defaultPrevented;
      });
      assert.equal(spacePrevented, false);
      assert.equal(submitPresses, 0);
      act(() => {
        submit.click();
      });
      assert.equal(submitPresses, 1);

      // Safari confirms an IME candidate with Enter + isComposing=false + keyCode 229
      const input = tree.getByTestId("ime-input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        Object.defineProperty(event, "keyCode", { value: 229 });
        input.dispatchEvent(event);
      });
      assert.equal(submits, 0);
      DomTestController.dispatchKey(input, "Enter");
      assert.equal(submits, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the FilePickerPrimitive drag state while the pointer moves between the zone's children", () => {
    const dragStates: boolean[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        FilePickerPrimitive,
        {
          testId: "drag-zone",
          onDragStateChange: (dragging: boolean) => {
            dragStates.push(dragging);
          },
        },
        createElement("span", { "data-testid": "drag-zone-label" }, "Drop files here"),
      ),
    );

    try {
      const zone = tree.getByTestId("drag-zone");
      const label = tree.getByTestId("drag-zone-label");

      act(() => {
        zone.dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true }));
      });
      assert.deepEqual(dragStates, [true]);

      // Crossing from the zone onto its label, and from the label back onto the zone
      act(() => {
        zone.dispatchEvent(
          new MouseEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: label }),
        );
      });
      act(() => {
        label.dispatchEvent(
          new MouseEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: zone }),
        );
      });
      assert.deepEqual(dragStates, [true]);

      // Leaving the zone altogether ends the drag state
      act(() => {
        zone.dispatchEvent(
          new MouseEvent("dragleave", {
            bubbles: true,
            cancelable: true,
            relatedTarget: document.body,
          }),
        );
      });
      assert.deepEqual(dragStates, [true, false]);
    } finally {
      tree.unmount();
    }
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

    // "1.5" and "150%" are multipliers of the font size, not 1.5 device pixels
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
});
