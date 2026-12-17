import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import { useAdaptivePresentation } from "../dist/hooks/use_adaptive_presentation.js";
import { useBodyScrollLock } from "../dist/hooks/use_body_scroll_lock.js";
import { useFloatingPosition } from "../dist/hooks/use_floating_position.js";
import { useFocusVisibleModality } from "../dist/hooks/use_focus_visible_modality.js";
import { useMagneticHover } from "../dist/hooks/use_magnetic_hover.js";
import { usePressRipple } from "../dist/hooks/use_press_ripple.js";
import { useShakeOnInvalid } from "../dist/hooks/use_shake_on_invalid.js";
import { useStaggerDelay } from "../dist/hooks/use_stagger_delay.js";
import { CodeTokenizer, IconSlot, SurfaceEffectsResolver, TextSlot } from "../dist/shared/index.js";

import type { FloatingPositionResult } from "@voloux/ui/core";

import type { PressRippleItem } from "../dist/shared/index.js";

function useScrollLockProbe(props: { readonly locked: boolean }): null {
  useBodyScrollLock(props.locked);
  return null;
}

function useModalityProbe(props: {
  readonly visibility: "keyboard-only" | "always";
  readonly onCapture: (fn: () => boolean) => void;
}): null {
  const { shouldShowFocusRing } = useFocusVisibleModality(props.visibility);
  props.onCapture(shouldShowFocusRing);
  return null;
}

function useFloatingProbe(props: {
  readonly open: boolean;
  readonly onCapture: (result: FloatingPositionResult) => void;
}): null {
  const result = useFloatingPosition({
    open: props.open,
    anchorRect: { x: 100, y: 100, width: 80, height: 32 },
    floatingRect: { x: 0, y: 0, width: 160, height: 40 },
    placement: "bottom-start",
    offset: 8,
    padding: 8,
  });
  props.onCapture(result);
  return null;
}

function useAdaptiveProbe(props: {
  readonly onCapture: (mode: "web-style" | "native-style") => void;
}): null {
  const mode = useAdaptivePresentation();
  props.onCapture(mode);
  return null;
}

function defaultFalse(): boolean {
  return false;
}

function useShakeProbe(props: {
  readonly invalid: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (animation: string | undefined) => void;
}): null {
  const animation = useShakeOnInvalid(props.invalid, props.reducedMotion);
  props.onCapture(animation);
  return null;
}

type PressRippleSnapshot = ReturnType<typeof usePressRipple>;

function useRippleProbe(props: {
  readonly enabled: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (snapshot: PressRippleSnapshot) => void;
}): null {
  const snapshot = usePressRipple(props.enabled, props.reducedMotion);
  props.onCapture(snapshot);
  return null;
}

type MagneticHoverSnapshot = ReturnType<typeof useMagneticHover>;

function useMagneticProbe(props: {
  readonly magnetism: number;
  readonly disabled: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (snapshot: MagneticHoverSnapshot) => void;
}): null {
  const snapshot = useMagneticHover(props.magnetism, props.disabled, props.reducedMotion);
  props.onCapture(snapshot);
  return null;
}

function useStaggerProbe(props: {
  readonly index: number;
  readonly options?:
    | {
        readonly stepMs?: number | undefined;
        readonly maxMs?: number | undefined;
        readonly durationScale?: number | undefined;
        readonly reducedMotion?: boolean | undefined;
      }
    | undefined;
  readonly onCapture: (delay: string | undefined) => void;
}): null {
  const delay = useStaggerDelay(props.index, props.options);
  props.onCapture(delay);
  return null;
}

await describe("shared @voloux/ui hooks and utilities", async () => {
  await it("useBodyScrollLock reference-counts locks and restores previous overflow", () => {
    const view = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(useScrollLockProbe, { locked: false }),
        createElement(useScrollLockProbe, { locked: false }),
      ),
    );
    try {
      document.body.style.overflow = "auto";
      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: true }),
          createElement(useScrollLockProbe, { locked: false }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: true }),
          createElement(useScrollLockProbe, { locked: true }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: false }),
          createElement(useScrollLockProbe, { locked: true }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: false }),
          createElement(useScrollLockProbe, { locked: false }),
        ),
      );
      assert.equal(document.body.style.overflow, "auto");
    } finally {
      view.unmount();
    }
  });

  await it("useBodyScrollLock is SSR-safe", () => {
    const html = DomTestController.renderSsr(createElement(useScrollLockProbe, { locked: true }));
    assert.equal(html, "");
  });

  await it("useFocusVisibleModality tracks keyboard vs pointer and respects always", () => {
    let checkKeyboardOnly: () => boolean = defaultFalse;
    let checkAlways: () => boolean = defaultFalse;

    const view = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(useModalityProbe, {
          visibility: "keyboard-only",
          onCapture: (fn) => {
            checkKeyboardOnly = fn;
          },
        }),
        createElement(useModalityProbe, {
          visibility: "always",
          onCapture: (fn) => {
            checkAlways = fn;
          },
        }),
      ),
    );

    try {
      document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      assert.equal(checkKeyboardOnly(), false);
      assert.equal(checkAlways(), true);

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      assert.equal(checkKeyboardOnly(), true);
      assert.equal(checkAlways(), true);
    } finally {
      view.unmount();
    }
  });

  await it("SurfaceEffectsResolver.resolveBackdropBlurStyle includes blur only when enabled and not reduced transparency", () => {
    const blurred = SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: true,
      reducedTransparency: false,
      blurPx: 12,
    });
    assert.equal(blurred.backgroundColor, "rgba(0, 0, 0, 0.4)");
    assert.equal(blurred.backdropFilter, "blur(12px)");
    assert.equal(blurred.WebkitBackdropFilter, "blur(12px)");

    const reduced = SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: true,
      reducedTransparency: true,
    });
    assert.equal(reduced.backgroundColor, "rgba(0, 0, 0, 0.4)");
    assert.equal(reduced.backdropFilter, undefined);
    assert.equal(reduced.WebkitBackdropFilter, undefined);

    const disabled = SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: false,
      reducedTransparency: false,
    });
    assert.equal(disabled.backdropFilter, undefined);
  });

  await it("IconSlot renders Bootstrap Icon for direct names and legacy structural aliases, wraps raw strings in TextPrimitive, and passes through elements", () => {
    const rocketHtml = DomTestController.renderSsr(
      createElement(
        "span",
        null,
        createElement(IconSlot, { icon: "rocket-takeoff", size: 18, color: "blue" }),
      ),
    );
    assert.ok(rocketHtml.includes("<svg"));
    assert.ok(rocketHtml.includes('data-vx-icon="rocket-takeoff"'));
    assert.ok(rocketHtml.includes('data-vx-icon-set="bootstrap"'));

    const heartHtml = DomTestController.renderSsr(
      createElement(
        "span",
        null,
        createElement(IconSlot, { icon: "heart-fill", size: 16, color: "red" }),
      ),
    );
    assert.ok(heartHtml.includes('data-vx-icon="heart-fill"'));
    assert.ok(heartHtml.includes('data-vx-icon-set="bootstrap"'));

    const closeAliasHtml = DomTestController.renderSsr(
      createElement(
        "span",
        null,
        createElement(IconSlot, { icon: "close", size: 18, color: "red" }),
      ),
    );
    assert.ok(closeAliasHtml.includes("<svg"));
    assert.ok(closeAliasHtml.includes('data-vx-icon="x-lg"'));
    assert.ok(closeAliasHtml.includes('data-vx-icon-set="bootstrap"'));

    const alertAliasHtml = DomTestController.renderSsr(
      createElement(
        "span",
        null,
        createElement(IconSlot, { icon: "alert-triangle", size: 18, color: "amber" }),
      ),
    );
    assert.ok(alertAliasHtml.includes('data-vx-icon="exclamation-triangle"'));
    assert.ok(alertAliasHtml.includes('data-vx-icon-set="bootstrap"'));

    const checkHtml = DomTestController.renderSsr(
      createElement(
        "span",
        null,
        createElement(IconSlot, { icon: "check", size: 18, color: "green" }),
      ),
    );
    assert.ok(checkHtml.includes("<svg"));
    assert.ok(checkHtml.includes('data-vx-icon-set="bootstrap"'));

    const unknownHtml = DomTestController.renderSsr(
      createElement(
        "div",
        null,
        createElement(IconSlot, { icon: "🔥", size: 20, color: "orange" }),
      ),
    );
    assert.ok(unknownHtml.includes("<span"));
    assert.ok(unknownHtml.includes("🔥"));

    const customElement = createElement("span", { "data-custom": "1" }, "icon");
    assert.equal(
      DomTestController.renderSsr(createElement(IconSlot, { icon: customElement })),
      '<span data-custom="1">icon</span>',
    );
  });

  await it("TextSlot wraps string and number values in TextPrimitive and passes elements/null/undefined through", () => {
    const stringHtml = DomTestController.renderSsr(
      createElement(
        "div",
        null,
        createElement(TextSlot, { content: "Hello", style: { fontSize: 14 } }),
      ),
    );
    assert.ok(stringHtml.includes("<span"));
    assert.ok(stringHtml.includes("Hello"));

    const numberHtml = DomTestController.renderSsr(
      createElement("div", null, createElement(TextSlot, { content: 42 })),
    );
    assert.ok(numberHtml.includes("<span"));
    assert.ok(numberHtml.includes("42"));

    const customElement = createElement("strong", null, "Bold");
    assert.equal(
      DomTestController.renderSsr(createElement(TextSlot, { content: customElement })),
      "<strong>Bold</strong>",
    );
    assert.equal(DomTestController.renderSsr(createElement(TextSlot, { content: null })), "");
    assert.equal(DomTestController.renderSsr(createElement(TextSlot, { content: undefined })), "");
  });

  await it("useFloatingPosition computes coordinates when open and returns neutral coordinates when closed", () => {
    const captured: FloatingPositionResult[] = [];
    const onCapture = (result: FloatingPositionResult): void => {
      captured.push(result);
    };

    const view = DomTestController.renderWeb(
      createElement(useFloatingProbe, { open: false, onCapture }),
    );
    try {
      const closedResult = captured.at(-1);
      assert.ok(closedResult !== undefined);
      assert.equal(closedResult.x, 0);
      assert.equal(closedResult.y, 0);
      assert.equal(closedResult.placement, "bottom-start");

      view.rerender(createElement(useFloatingProbe, { open: true, onCapture }));
      const openResult = captured.at(-1);
      assert.ok(openResult !== undefined);
      assert.equal(openResult.x, 100);
      assert.equal(openResult.y, 140);
      assert.equal(openResult.placement, "bottom-start");
    } finally {
      view.unmount();
    }
  });

  await it("useAdaptivePresentation resolves native-style and web-style from config", () => {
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

  await it("CodeTokenizer.tokenizeCodeLine tokenizes JS/TS, JSON, CSS, HTML, Python, Bash, SQL, and Markdown", () => {
    const tsTokens = CodeTokenizer.tokenizeCodeLine("const count: number = 42; // hi", "ts");
    assert.ok(tsTokens.some((token) => token.kind === "keyword" && token.value === "const"));
    assert.ok(tsTokens.some((token) => token.kind === "type" && token.value === "number"));
    assert.ok(tsTokens.some((token) => token.kind === "number" && token.value === "42"));
    assert.ok(tsTokens.some((token) => token.kind === "comment" && token.value === "// hi"));

    const jsonTokens = CodeTokenizer.tokenizeCodeLine('{"ok": true, "n": 3}', "json");
    assert.ok(jsonTokens.some((token) => token.kind === "string" && token.value === '"ok"'));
    assert.ok(jsonTokens.some((token) => token.kind === "keyword" && token.value === "true"));
    assert.ok(jsonTokens.some((token) => token.kind === "number" && token.value === "3"));

    const cssTokens = CodeTokenizer.tokenizeCodeLine("color: #ff00aa; /* accent */", "css");
    assert.ok(cssTokens.some((token) => token.kind === "type" && token.value === "color"));
    assert.ok(cssTokens.some((token) => token.kind === "number" && token.value === "#ff00aa"));
    assert.ok(cssTokens.some((token) => token.kind === "comment"));

    const htmlTokens = CodeTokenizer.tokenizeCodeLine(
      '<div class="card"><!-- note --></div>',
      "html",
    );
    assert.ok(htmlTokens.some((token) => token.kind === "keyword" && token.value === "div"));
    assert.ok(htmlTokens.some((token) => token.kind === "type" && token.value === "class"));
    assert.ok(htmlTokens.some((token) => token.kind === "string" && token.value === '"card"'));
    assert.ok(
      htmlTokens.some((token) => token.kind === "comment" && token.value === "<!-- note -->"),
    );

    const pyTokens = CodeTokenizer.tokenizeCodeLine(
      "def greet(name: str) -> None: # doc",
      "python",
    );
    assert.ok(pyTokens.some((token) => token.kind === "keyword" && token.value === "def"));
    assert.ok(pyTokens.some((token) => token.kind === "type" && token.value === "str"));
    assert.ok(pyTokens.some((token) => token.kind === "comment"));

    const bashTokens = CodeTokenizer.tokenizeCodeLine('export PATH="$HOME/bin" # path', "bash");
    assert.ok(bashTokens.some((token) => token.kind === "keyword" && token.value === "export"));
    assert.ok(bashTokens.some((token) => token.kind === "string"));
    assert.ok(bashTokens.some((token) => token.kind === "comment"));

    const sqlTokens = CodeTokenizer.tokenizeCodeLine(
      "SELECT id FROM users WHERE age > 21 -- filter",
      "sql",
    );
    assert.ok(sqlTokens.some((token) => token.kind === "keyword" && token.value === "SELECT"));
    assert.ok(sqlTokens.some((token) => token.kind === "number" && token.value === "21"));
    assert.ok(sqlTokens.some((token) => token.kind === "comment"));

    const mdTokens = CodeTokenizer.tokenizeCodeLine("## Heading", "markdown");
    assert.ok(mdTokens.some((token) => token.kind === "punctuation" && token.value === "##"));
    assert.ok(mdTokens.some((token) => token.kind === "keyword" && token.value === " Heading"));

    assert.deepEqual(CodeTokenizer.tokenizeCodeLine("", "ts"), []);
    assert.deepEqual(CodeTokenizer.tokenizeCodeLine("plain text"), [
      { kind: "plain", value: "plain text" },
    ]);
  });

  await it("SurfaceEffectsResolver.resolveFocusRingShadow produces accurate boxShadow for solid, double, and glow", () => {
    const config = ConfigController.resolve({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563eb", neutral: "#64748b" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
    });
    const tokens = TokenCompilerController.compile(config);
    const schemeTokens = tokens.light;

    const solid = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 2, style: "solid", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(solid, `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.focusRing}`);

    const solidNoOffset = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 0, style: "solid", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(solidNoOffset, `0 0 0 2px ${schemeTokens.focusRing}`);

    const doubled = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 2, style: "double", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(
      doubled,
      `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.focusRing}, 0 0 0 6px ${schemeTokens.canvas}, 0 0 0 8px ${schemeTokens.focusRing}`,
    );

    const glow = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 2, style: "glow", visibility: "always" },
      schemeTokens,
    );
    assert.ok(
      glow.startsWith(
        `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.focusRing}, 0 0 8px `,
      ),
    );
  });

  await it("useShakeOnInvalid triggers shake only on false-to-true transition and clears after timeout", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let captured: string | undefined;
    const onCapture = (animation: string | undefined): void => {
      captured = animation;
    };

    const view = DomTestController.renderWeb(
      createElement(useShakeProbe, { invalid: false, reducedMotion: false, onCapture }),
    );
    try {
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useShakeProbe, { invalid: true, reducedMotion: false, onCapture }),
      );
      assert.equal(captured, "vx-shake 320ms var(--vx-motion-ease-standard, ease-in-out)");

      act(() => {
        t.mock.timers.tick(350);
      });
      assert.equal(captured, undefined);

      // Reset to false, then transition to true with reducedMotion enabled
      view.rerender(
        createElement(useShakeProbe, { invalid: false, reducedMotion: true, onCapture }),
      );
      view.rerender(
        createElement(useShakeProbe, { invalid: true, reducedMotion: true, onCapture }),
      );
      assert.equal(captured, undefined);
    } finally {
      view.unmount();
    }

    // Mounting with invalid already true should not trigger a shake
    let initialInvalidCaptured: string | undefined = "sentinel";
    const initialView = DomTestController.renderWeb(
      createElement(useShakeProbe, {
        invalid: true,
        reducedMotion: false,
        onCapture: (animation) => {
          initialInvalidCaptured = animation;
        },
      }),
    );
    try {
      assert.equal(initialInvalidCaptured, undefined);
    } finally {
      initialView.unmount();
    }
  });

  await it("usePressRipple captures relative/center coords, caps at 3 ripples, and expires after 500ms", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let snapshot: PressRippleSnapshot | undefined;
    const onCapture = (next: PressRippleSnapshot): void => {
      snapshot = next;
    };

    const rect = { left: 10, top: 20, width: 100, height: 40 };
    const currentTarget = { getBoundingClientRect: () => rect };

    const view = DomTestController.renderWeb(
      createElement(useRippleProbe, { enabled: true, reducedMotion: false, onCapture }),
    );
    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.ripples.length, 0);

      // Pointer trigger with explicit coordinates
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 1);
      const first: PressRippleItem | undefined = snapshot.ripples[0];
      assert.ok(first !== undefined);
      assert.equal(first.x, 25);
      assert.equal(first.y, 12);
      assert.equal(first.size, 200);

      // Keyboard/programmatic trigger without coordinates defaults to center
      act(() => {
        snapshot?.triggerRipple({ currentTarget });
      });
      assert.equal(snapshot.ripples.length, 2);
      const second: PressRippleItem | undefined = snapshot.ripples[1];
      assert.ok(second !== undefined);
      assert.equal(second.x, 50);
      assert.equal(second.y, 20);

      // Trigger two more to exceed cap of 3
      act(() => {
        snapshot?.triggerRipple({ clientX: 15, clientY: 25, currentTarget });
        snapshot?.triggerRipple({ clientX: 90, clientY: 50, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 3);
      assert.equal(snapshot.ripples[0]?.id, second.id);

      // All ripples expire after 500ms
      act(() => {
        t.mock.timers.tick(500);
      });
      assert.equal(snapshot.ripples.length, 0);

      // Disabled or reducedMotion suppresses ripples
      view.rerender(
        createElement(useRippleProbe, { enabled: false, reducedMotion: false, onCapture }),
      );
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 0);

      view.rerender(
        createElement(useRippleProbe, { enabled: true, reducedMotion: true, onCapture }),
      );
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 0);
    } finally {
      view.unmount();
    }
  });

  await it("useMagneticHover computes clamped damped offset and resets on leave or when inactive", () => {
    let snapshot: MagneticHoverSnapshot | undefined;
    const onCapture = (next: MagneticHoverSnapshot): void => {
      snapshot = next;
    };

    const rect = { left: 100, top: 200, width: 100, height: 50 };
    const currentTarget = { getBoundingClientRect: () => rect };

    const view = DomTestController.renderWeb(
      createElement(useMagneticProbe, {
        magnetism: 0.8,
        disabled: false,
        reducedMotion: false,
        onCapture,
      }),
    );
    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Halfway to right edge (center is 150,225; right edge is 200) -> normalizedX = 0.5 -> 0.5 * 4 = 2
      act(() => {
        snapshot?.onPointerMove({ clientX: 175, clientY: 225, currentTarget });
      });
      assert.equal(snapshot.offsetX, 2);
      assert.equal(snapshot.offsetY, 0);

      // Far beyond bounds clamps to ±(magnetism * 5) = ±4
      act(() => {
        snapshot?.onPointerMove({ clientX: 500, clientY: -100, currentTarget });
      });
      assert.equal(snapshot.offsetX, 4);
      assert.equal(snapshot.offsetY, -4);

      // Leave resets to (0, 0)
      act(() => {
        snapshot?.onPointerLeave();
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Disabled ignores pointer moves
      view.rerender(
        createElement(useMagneticProbe, {
          magnetism: 0.8,
          disabled: true,
          reducedMotion: false,
          onCapture,
        }),
      );
      act(() => {
        snapshot?.onPointerMove({ clientX: 200, clientY: 250, currentTarget });
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Reduced motion ignores pointer moves
      view.rerender(
        createElement(useMagneticProbe, {
          magnetism: 0.8,
          disabled: false,
          reducedMotion: true,
          onCapture,
        }),
      );
      act(() => {
        snapshot?.onPointerMove({ clientX: 200, clientY: 250, currentTarget });
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);
    } finally {
      view.unmount();
    }
  });

  await it("useStaggerDelay computes scaled clamped delay and returns undefined when reduced or zero", () => {
    let captured: string | undefined;
    const onCapture = (delay: string | undefined): void => {
      captured = delay;
    };

    const view = DomTestController.renderWeb(
      createElement(useStaggerProbe, { index: 0, onCapture }),
    );
    try {
      assert.equal(captured, undefined);

      view.rerender(createElement(useStaggerProbe, { index: 2, onCapture }));
      assert.equal(captured, "80ms");

      view.rerender(
        createElement(useStaggerProbe, {
          index: 10,
          options: { stepMs: 50, maxMs: 200, durationScale: 1.5 },
          onCapture,
        }),
      );
      assert.equal(captured, "300ms");

      view.rerender(
        createElement(useStaggerProbe, {
          index: -3,
          options: { stepMs: 50, maxMs: 200 },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useStaggerProbe, {
          index: 3,
          options: { stepMs: 40, reducedMotion: true },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useStaggerProbe, {
          index: 3,
          options: { stepMs: 40, durationScale: 0 },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);
    } finally {
      view.unmount();
    }
  });
});
