import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { resolveConfig } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { compileTokens } from "@voloux/ui/tokens";

import { useAdaptivePresentation } from "../dist/hooks/use-adaptive-presentation.js";
import { useBodyScrollLock } from "../dist/hooks/use-body-scroll-lock.js";
import { useFloatingPosition } from "../dist/hooks/use-floating-position.js";
import { useFocusVisibleModality } from "../dist/hooks/use-focus-visible-modality.js";
import { useMagneticHover } from "../dist/hooks/use-magnetic-hover.js";
import { usePressRipple } from "../dist/hooks/use-press-ripple.js";
import { useShakeOnInvalid } from "../dist/hooks/use-shake-on-invalid.js";
import { useStaggerDelay } from "../dist/hooks/use-stagger-delay.js";
import { renderIconSlot } from "../dist/utils/render-icon-slot.js";
import { renderTextSlot } from "../dist/utils/render-text-slot.js";
import { resolveBackdropBlurStyle } from "../dist/utils/resolve-backdrop-blur-style.js";
import { resolveFocusRingShadow } from "../dist/utils/resolve-focus-ring-shadow.js";
import { tokenizeCodeLine } from "../dist/utils/tokenize-code-line.js";

import type { FloatingPositionResult } from "@voloux/ui/core";

import type { PressRippleItem } from "../dist/types/press-ripple-item.js";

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
    const view = renderWeb(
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
    const html = renderSsr(createElement(useScrollLockProbe, { locked: true }));
    assert.equal(html, "");
  });

  await it("useFocusVisibleModality tracks keyboard vs pointer and respects always", () => {
    let checkKeyboardOnly: () => boolean = defaultFalse;
    let checkAlways: () => boolean = defaultFalse;

    const view = renderWeb(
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

  await it("resolveBackdropBlurStyle includes blur only when enabled and not reduced transparency", () => {
    const blurred = resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: true,
      reducedTransparency: false,
      blurPx: 12,
    });
    assert.equal(blurred.backgroundColor, "rgba(0, 0, 0, 0.4)");
    assert.equal(blurred.backdropFilter, "blur(12px)");
    assert.equal(blurred.WebkitBackdropFilter, "blur(12px)");

    const reduced = resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: true,
      reducedTransparency: true,
    });
    assert.equal(reduced.backgroundColor, "rgba(0, 0, 0, 0.4)");
    assert.equal(reduced.backdropFilter, undefined);
    assert.equal(reduced.WebkitBackdropFilter, undefined);

    const disabled = resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.4)",
      backdropBlur: false,
      reducedTransparency: false,
    });
    assert.equal(disabled.backdropFilter, undefined);
  });

  await it("renderIconSlot renders Bootstrap Icon for direct names and legacy structural aliases, wraps raw strings in TextPrimitive, and passes through elements", () => {
    const rocketHtml = renderSsr(
      createElement("span", null, renderIconSlot("rocket-takeoff", { size: 18, color: "blue" })),
    );
    assert.ok(rocketHtml.includes("<svg"));
    assert.ok(rocketHtml.includes('data-vx-icon="rocket-takeoff"'));
    assert.ok(rocketHtml.includes('data-vx-icon-set="bootstrap"'));

    const heartHtml = renderSsr(
      createElement("span", null, renderIconSlot("heart-fill", { size: 16, color: "red" })),
    );
    assert.ok(heartHtml.includes('data-vx-icon="heart-fill"'));
    assert.ok(heartHtml.includes('data-vx-icon-set="bootstrap"'));

    const closeAliasHtml = renderSsr(
      createElement("span", null, renderIconSlot("close", { size: 18, color: "red" })),
    );
    assert.ok(closeAliasHtml.includes("<svg"));
    assert.ok(closeAliasHtml.includes('data-vx-icon="x-lg"'));
    assert.ok(closeAliasHtml.includes('data-vx-icon-set="bootstrap"'));

    const alertAliasHtml = renderSsr(
      createElement("span", null, renderIconSlot("alert-triangle", { size: 18, color: "amber" })),
    );
    assert.ok(alertAliasHtml.includes('data-vx-icon="exclamation-triangle"'));
    assert.ok(alertAliasHtml.includes('data-vx-icon-set="bootstrap"'));

    const checkHtml = renderSsr(
      createElement("span", null, renderIconSlot("check", { size: 18, color: "green" })),
    );
    assert.ok(checkHtml.includes("<svg"));
    assert.ok(checkHtml.includes('data-vx-icon-set="bootstrap"'));

    const unknownHtml = renderSsr(
      createElement("div", null, renderIconSlot("🔥", { size: 20, color: "orange" })),
    );
    assert.ok(unknownHtml.includes("<span"));
    assert.ok(unknownHtml.includes("🔥"));

    const customElement = createElement("span", { "data-custom": "1" }, "icon");
    assert.equal(renderIconSlot(customElement), customElement);
  });

  await it("renderTextSlot wraps string and number values in TextPrimitive and passes elements/null/undefined through", () => {
    const stringHtml = renderSsr(
      createElement("div", null, renderTextSlot("Hello", { fontSize: 14 })),
    );
    assert.ok(stringHtml.includes("<span"));
    assert.ok(stringHtml.includes("Hello"));

    const numberHtml = renderSsr(createElement("div", null, renderTextSlot(42)));
    assert.ok(numberHtml.includes("<span"));
    assert.ok(numberHtml.includes("42"));

    const customElement = createElement("strong", null, "Bold");
    assert.equal(renderTextSlot(customElement), customElement);
    assert.equal(renderTextSlot(null), null);
    assert.equal(renderTextSlot(undefined), undefined);
  });

  await it("useFloatingPosition computes coordinates when open and returns neutral coordinates when closed", () => {
    const captured: FloatingPositionResult[] = [];
    const onCapture = (result: FloatingPositionResult): void => {
      captured.push(result);
    };

    const view = renderWeb(createElement(useFloatingProbe, { open: false, onCapture }));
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

    const view = renderWeb(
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

  await it("tokenizeCodeLine tokenizes JS/TS, JSON, CSS, HTML, Python, Bash, SQL, and Markdown", () => {
    const tsTokens = tokenizeCodeLine("const count: number = 42; // hi", "ts");
    assert.ok(tsTokens.some((token) => token.kind === "keyword" && token.value === "const"));
    assert.ok(tsTokens.some((token) => token.kind === "type" && token.value === "number"));
    assert.ok(tsTokens.some((token) => token.kind === "number" && token.value === "42"));
    assert.ok(tsTokens.some((token) => token.kind === "comment" && token.value === "// hi"));

    const jsonTokens = tokenizeCodeLine('{"ok": true, "n": 3}', "json");
    assert.ok(jsonTokens.some((token) => token.kind === "string" && token.value === '"ok"'));
    assert.ok(jsonTokens.some((token) => token.kind === "keyword" && token.value === "true"));
    assert.ok(jsonTokens.some((token) => token.kind === "number" && token.value === "3"));

    const cssTokens = tokenizeCodeLine("color: #ff00aa; /* accent */", "css");
    assert.ok(cssTokens.some((token) => token.kind === "type" && token.value === "color"));
    assert.ok(cssTokens.some((token) => token.kind === "number" && token.value === "#ff00aa"));
    assert.ok(cssTokens.some((token) => token.kind === "comment"));

    const htmlTokens = tokenizeCodeLine('<div class="card"><!-- note --></div>', "html");
    assert.ok(htmlTokens.some((token) => token.kind === "keyword" && token.value === "div"));
    assert.ok(htmlTokens.some((token) => token.kind === "type" && token.value === "class"));
    assert.ok(htmlTokens.some((token) => token.kind === "string" && token.value === '"card"'));
    assert.ok(
      htmlTokens.some((token) => token.kind === "comment" && token.value === "<!-- note -->"),
    );

    const pyTokens = tokenizeCodeLine("def greet(name: str) -> None: # doc", "python");
    assert.ok(pyTokens.some((token) => token.kind === "keyword" && token.value === "def"));
    assert.ok(pyTokens.some((token) => token.kind === "type" && token.value === "str"));
    assert.ok(pyTokens.some((token) => token.kind === "comment"));

    const bashTokens = tokenizeCodeLine('export PATH="$HOME/bin" # path', "bash");
    assert.ok(bashTokens.some((token) => token.kind === "keyword" && token.value === "export"));
    assert.ok(bashTokens.some((token) => token.kind === "string"));
    assert.ok(bashTokens.some((token) => token.kind === "comment"));

    const sqlTokens = tokenizeCodeLine("SELECT id FROM users WHERE age > 21 -- filter", "sql");
    assert.ok(sqlTokens.some((token) => token.kind === "keyword" && token.value === "SELECT"));
    assert.ok(sqlTokens.some((token) => token.kind === "number" && token.value === "21"));
    assert.ok(sqlTokens.some((token) => token.kind === "comment"));

    const mdTokens = tokenizeCodeLine("## Heading", "markdown");
    assert.ok(mdTokens.some((token) => token.kind === "punctuation" && token.value === "##"));
    assert.ok(mdTokens.some((token) => token.kind === "keyword" && token.value === " Heading"));

    assert.deepEqual(tokenizeCodeLine("", "ts"), []);
    assert.deepEqual(tokenizeCodeLine("plain text"), [{ kind: "plain", value: "plain text" }]);
  });

  await it("resolveFocusRingShadow produces accurate boxShadow for solid, double, and glow", () => {
    const config = resolveConfig({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563eb", neutral: "#64748b" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
    });
    const tokens = compileTokens(config);
    const schemeTokens = tokens.light;

    const solid = resolveFocusRingShadow(
      { width: 2, offset: 2, style: "solid", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(solid, `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.focusRing}`);

    const solidNoOffset = resolveFocusRingShadow(
      { width: 2, offset: 0, style: "solid", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(solidNoOffset, `0 0 0 2px ${schemeTokens.focusRing}`);

    const doubled = resolveFocusRingShadow(
      { width: 2, offset: 2, style: "double", visibility: "keyboard-only" },
      schemeTokens,
    );
    assert.equal(
      doubled,
      `0 0 0 2px ${schemeTokens.canvas}, 0 0 0 4px ${schemeTokens.focusRing}, 0 0 0 6px ${schemeTokens.canvas}, 0 0 0 8px ${schemeTokens.focusRing}`,
    );

    const glow = resolveFocusRingShadow(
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

    const view = renderWeb(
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
    const initialView = renderWeb(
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

    const view = renderWeb(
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

    const view = renderWeb(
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

    const view = renderWeb(createElement(useStaggerProbe, { index: 0, onCapture }));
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
