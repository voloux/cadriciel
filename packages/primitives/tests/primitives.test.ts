import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";

import {
  AudioPrimitive,
  Box,
  FilePickerPrimitive,
  FocusScopePrimitive,
  IconAdapterContext,
  IconDefaultsContext,
  MeasuredView,
  MediaPrimitive,
  PortalPrimitive,
  PressablePrimitive,
  SafeAreaPrimitive,
  ScrollViewPrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
  VectorCanvas,
  VideoPrimitive,
  isApplePlatform,
  normalizeNativeTextStyle,
  normalizeNativeViewStyle,
  structuralIconPaths,
  useClipboard,
  useKeyboardHeight,
  useOutsidePress,
  useViewport,
} from "../dist/index.web.js";

import type { ReactElement } from "react";

import type { IconAdapter, StructuralIconName } from "../dist/index.web.js";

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
];

await describe("@voloux/primitives", async () => {
  await it("renders Box with semantic element, ARIA attributes, and dir", () => {
    const tree = renderWeb(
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
    const tree = renderWeb(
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

    const tree = renderWeb(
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

      dispatchKey(activeBtn, "Enter");
      assert.equal(pressCount, 2);

      dispatchKey(activeBtn, " ");
      assert.equal(pressCount, 3);

      const softDisabled = tree.getByTestId("btn-aria-disabled");
      assert.equal(softDisabled.getAttribute("aria-disabled"), "true");
      assert.equal(softDisabled.hasAttribute("disabled"), false);

      act(() => {
        softDisabled.click();
      });
      dispatchKey(softDisabled, "Enter");
      dispatchKey(softDisabled, " ");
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

    const tree = renderWeb(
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

      dispatchKey(input, "Enter");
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

    const tree = renderWeb(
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
    const tree = renderWeb(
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

    const tree = renderWeb(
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

      dispatchKey(second, "Tab");
      assert.equal(document.activeElement, first);

      dispatchKey(first, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, second);

      dispatchKey(second, "Escape");
      assert.equal(escaped, true);
    } finally {
      tree.unmount();
    }
  });

  await it("renders all 38 StructuralIcon paths and supports custom IconAdapter", () => {
    assert.equal(Object.keys(structuralIconPaths).length, 38);

    const tree = renderWeb(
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

    const customTree = renderWeb(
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
    const tree = renderWeb(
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

    const tree = renderWeb(createElement(useHookHarness));

    try {
      const inside = tree.getByTestId("inside-box");
      assert.ok(inside.textContent.includes("|kb:0|copied:false"));

      dispatchPointer(inside, "pointerdown");
      assert.equal(outsideCount, 0);

      const outside = tree.getByTestId("outside-box");
      dispatchPointer(outside, "pointerdown");
      assert.equal(outsideCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR static markup rendering without browser globals", () => {
    const html = renderSsr(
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
    const tree = renderWeb(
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

    const ssrHtml = renderSsr(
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
    const tree = renderWeb(
      createElement(
        IconDefaultsContext,
        { value: { defaultSize: 24, strokeWidth: 2, lineCap: "square", opticalWeightMatch: true } },
        createElement(StructuralIcon, { name: "check", testId: "icon-from-ctx" }),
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
      const scaledStroke = Number(fromCtx.getAttribute("stroke-width"));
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

    const tree = renderWeb(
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
      dispatchKey(outside, "Escape");
      assert.equal(escapeCount, 1);

      const inside = tree.getByTestId("inside-btn");
      inside.focus();
      dispatchKey(inside, "Escape");
      assert.equal(escapeCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("applies scrollbar styles on ScrollViewPrimitive and handles PressablePrimitive pointer cancel/leave", () => {
    let pressOutCount = 0;

    const tree = renderWeb(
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
      assert.equal(btn.style.outlineStyle, "none");

      dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointerout", { bubbles: true }));
      });
      assert.equal(pressOutCount, 1);

      dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointercancel", { bubbles: true }));
      });
      assert.equal(pressOutCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("normalizes CSS styles into React Native viewStyle and extractedTextStyle", () => {
    const { viewStyle, extractedTextStyle } = normalizeNativeViewStyle({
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
    const resolved = normalizeNativeTextStyle(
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

    const genericOnly = normalizeNativeViewStyle({ fontFamily: "ui-monospace, monospace" });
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

    const tree = renderWeb(createElement(useMultiRefHarness));

    try {
      dispatchPointer(tree.getByTestId("multi-trigger"), "pointerdown");
      assert.equal(outsideCount, 0);

      dispatchPointer(tree.getByTestId("multi-panel"), "pointerdown");
      assert.equal(outsideCount, 0);

      dispatchPointer(tree.getByTestId("multi-outside"), "pointerdown");
      assert.equal(outsideCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders AudioPrimitive, VideoPrimitive, FilePickerPrimitive, and checks isApplePlatform", () => {
    assert.equal(typeof isApplePlatform(), "boolean");

    const tree = renderWeb(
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
    const tree = renderWeb(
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
    const { viewStyle } = normalizeNativeViewStyle({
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
});
