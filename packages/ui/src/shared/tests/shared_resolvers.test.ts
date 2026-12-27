import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  BodyScrollLockController,
  BoxStyleResolver,
  CodeTokenizer,
  ComponentTokenOverrideResolver,
  ControlLabelStyleResolver,
  countFittingItems,
  DomInteractionController,
  estimateWordWidth,
  FillHeightStyleResolver,
  findClosestNodeIndex,
  FirstLineStyleResolver,
  FittedWidthStyleResolver,
  FoldStyleResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
  LineNumberStyleResolver,
  MicroTextStyleResolver,
  OptionTypeaheadController,
  PaintStyleResolver,
  PanelSizeStyleResolver,
  RatioFrameStyleResolver,
  RowHeightStyleResolver,
  SpacingValueResolver,
  SurfaceEffectsResolver,
} from "../../../dist/shared/index.js";
import { ScrollReachStyleResolver } from "../../../dist/shared/styles/scroll_reach_style_resolver.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

/** An element of a row, `width` pixels wide. */
function placeAt(left: number, width: number): { readonly getBoundingClientRect: () => object } {
  const rect = { left, right: left + width, width, top: 0, bottom: 40, height: 40 };
  return { getBoundingClientRect: () => rect };
}

function widthWith(margins: object): unknown {
  return BoxStyleResolver.resolveFullWidth(margins).width;
}

function countInRoom(
  itemWidths: readonly number[],
  room: number,
  minimumItemWidth?: number,
): number {
  return countFittingItems({
    itemWidths,
    room,
    gap: 10,
    overflowButtonWidth: 40,
    minimumItemWidth,
  });
}

/** The name of the keyframes for the backdrop of a dialog, without a blur of its own. */
function backdropAnimation(
  preset: "elevated" | "frosted-acrylic",
  options: { backdropBlur?: boolean; isExiting?: boolean; reducedTransparency?: boolean } = {},
): string | undefined {
  return SurfaceEffectsResolver.resolveBackdropAnimation({
    backdropBlur: false,
    isExiting: false,
    reducedTransparency: false,
    scheme: "light",
    tokens: TokenCompilerController.compile(ConfigController.resolve({ preset })),
    ...options,
  }).split(" ")[0];
}

function compileTestTokens(overrides?: {
  readonly inputBg?: string;
  readonly inputRadius?: string;
  readonly inputFill?: "recessed" | "surface";
}) {
  const config = ConfigController.resolve({
    version: "1.0",
    preset: "flat",
    palette: { brand: "#2563EB", neutral: "#64748B" },
    typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 8 },
    defaults: {
      input: overrides?.inputFill !== undefined ? { fill: overrides.inputFill } : undefined,
      tokens: { inputBg: overrides?.inputBg, inputRadius: overrides?.inputRadius },
    },
  });
  return TokenCompilerController.compile(config);
}

/** The box that scrolls below the header of a panel with a style, in a right-to-left page. */
function reachIn(panelStyle: PrimitiveStyle, reach = 8): PrimitiveStyle {
  return ScrollReachStyleResolver.resolve({
    panelStyle,
    hasHeader: true,
    hasFooter: false,
    reach,
    direction: "rtl",
  });
}

await describe("@voloux/ui/shared resolvers and tokenizer", async () => {
  await it("parses radius and color token overrides in ComponentTokenOverrideResolver", () => {
    assert.equal(ComponentTokenOverrideResolver.parseRadiusToken("12px", 8), 12);
    assert.equal(ComponentTokenOverrideResolver.parseRadiusToken("6", 8), 6);
    assert.equal(ComponentTokenOverrideResolver.parseRadiusToken("-4px", 8), 0);
    assert.equal(ComponentTokenOverrideResolver.parseRadiusToken("invalid", 8), 8);
    assert.equal(ComponentTokenOverrideResolver.parseRadiusToken(undefined, 8), 8);
    assert.equal(ComponentTokenOverrideResolver.resolveColorToken("  #ffffff  "), "#ffffff");
    assert.equal(ComponentTokenOverrideResolver.resolveColorToken("   "), undefined);

    const resolver = new ComponentTokenOverrideResolver();
    assert.deepEqual(
      resolver.resolve({ radiusToken: "14px", fallbackRadius: 8, colorToken: "#f8fafc" }),
      { borderRadius: 14, backgroundColor: "#f8fafc" },
    );
  });

  await it("resolves InputSurfaceStyleResolver fill, inputBg, border states, and inputRadius overrides", () => {
    const defaultTokens = compileTestTokens({ inputFill: "surface" });
    const light = defaultTokens.light;

    const restSurface = InputSurfaceStyleResolver.resolveSurfaceStyle(defaultTokens.config, light, {
      emphasis: "outline",
      state: "rest",
      invalid: false,
      borderless: false,
    });
    assert.equal(restSurface.backgroundColor, light.surface);
    assert.equal(restSurface.borderColor, light.borderStrong);

    const focusSurface = InputSurfaceStyleResolver.resolveSurfaceStyle(
      defaultTokens.config,
      light,
      { emphasis: "outline", state: "focus", invalid: false, borderless: false },
    );
    assert.equal(focusSurface.borderColor, light.foregroundMuted);

    const invalidSurface = InputSurfaceStyleResolver.resolveSurfaceStyle(
      defaultTokens.config,
      light,
      { emphasis: "outline", state: "rest", invalid: true, borderless: false },
    );
    assert.equal(invalidSurface.backgroundColor, light.surface);
    assert.equal(Object.hasOwn(invalidSurface, "borderColor"), false);

    const customTokens = compileTestTokens({
      inputBg: "#f1f5f9",
      inputRadius: "16px",
      inputFill: "recessed",
    });
    const recessedWithBg = InputSurfaceStyleResolver.resolveSurfaceStyle(
      customTokens.config,
      customTokens.light,
      { emphasis: "outline", state: "rest", invalid: false, borderless: false },
    );
    assert.deepEqual(recessedWithBg, { backgroundColor: "#f1f5f9" });

    const ghostStyle = InputSurfaceStyleResolver.resolveSurfaceStyle(
      customTokens.config,
      customTokens.light,
      { emphasis: "ghost", state: "rest", invalid: false, borderless: false },
    );
    assert.deepEqual(ghostStyle, {});

    // inputRadius applies when shape is not explicitly overridden; explicitShape bypasses token override
    assert.equal(InputSurfaceStyleResolver.resolveRadius(customTokens, "rounded"), 16);
    assert.equal(
      InputSurfaceStyleResolver.resolveRadius(customTokens, "rounded", false, true),
      customTokens.radii.md,
    );
    assert.equal(InputSurfaceStyleResolver.resolveRadius(customTokens, "sharp", false, true), 0);
    assert.equal(
      InputSurfaceStyleResolver.resolveRadius(customTokens, "pill", true, true),
      customTokens.controlHeights.md / 2,
      "a field with several lines keeps the corners of a pill with one",
    );
    assert.equal(
      InputSurfaceStyleResolver.resolveRadius(customTokens, "pill", false, true),
      customTokens.radii.full,
    );
  });

  await it("keeps the corners of fields with several lines out of the text", () => {
    const tokens = compileTestTokens();
    const singleLine = tokens.controlHeights.md / 2;
    assert.equal(InputSurfaceStyleResolver.resolveRadius(tokens, "rounded", true), tokens.radii.md);
    assert.equal(InputSurfaceStyleResolver.resolveBoxRadius(tokens, "lg", 12), tokens.radii.lg);

    const round = compileTestTokens({ inputRadius: "48px" });
    assert.equal(InputSurfaceStyleResolver.resolveRadius(round, "rounded"), 48);
    assert.equal(InputSurfaceStyleResolver.resolveRadius(round, "rounded", true), singleLine);
    assert.equal(InputSurfaceStyleResolver.resolveBoxRadius(round, "md", 12), singleLine + 12);
  });

  await it("fades only the color of a clear backdrop around a panel of glass", () => {
    assert.equal(backdropAnimation("frosted-acrylic"), "vx-backdrop-in");
    assert.equal(backdropAnimation("frosted-acrylic", { isExiting: true }), "vx-backdrop-out");
    // Nothing is lost here: the backdrop has the blur, or the panel has none.
    assert.equal(backdropAnimation("frosted-acrylic", { backdropBlur: true }), "vx-fade-in");
    assert.equal(backdropAnimation("frosted-acrylic", { reducedTransparency: true }), "vx-fade-in");
    assert.equal(backdropAnimation("elevated"), "vx-fade-in");
    assert.equal(backdropAnimation("elevated", { isExiting: true }), "vx-fade-out");
  });

  await it("resolves backdrop blur and solid, glow, and double focus ring shadows in SurfaceEffectsResolver", () => {
    const blurred = SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.5)",
      backdropBlur: true,
      reducedTransparency: false,
      blurPx: 12,
    });
    assert.equal(blurred.backdropFilter, "blur(12px)");
    assert.equal(blurred.WebkitBackdropFilter, "blur(12px)");

    const reduced = SurfaceEffectsResolver.resolveBackdropBlurStyle({
      scrim: "rgba(0, 0, 0, 0.5)",
      backdropBlur: true,
      reducedTransparency: true,
    });
    assert.deepEqual(reduced, { backgroundColor: "rgba(0, 0, 0, 0.5)" });

    const tokens = compileTestTokens();
    const light = tokens.light;

    const solidRing = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 2, style: "solid", visibility: "keyboard-only" },
      light,
    );
    assert.equal(
      solidRing,
      `0 0 0 2px var(--vx-backdrop, ${light.canvas}), 0 0 0 4px ${light.focusRing}`,
    );

    const glowRing = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 0, style: "glow", visibility: "keyboard-only" },
      light,
    );
    assert.ok(glowRing.includes("0 0 8px"));

    const doubleRing = SurfaceEffectsResolver.resolveFocusRingShadow(
      { width: 2, offset: 1, style: "double", visibility: "keyboard-only" },
      light,
    );
    assert.equal(doubleRing.match(/0 0 0 \d+px/gu)?.length, 4);
    assert.ok(doubleRing.endsWith(`0 0 0 6px ${light.foreground}`));

    const insetRing = SurfaceEffectsResolver.resolveInsetFocusRingShadow(
      { width: 3, offset: 2, style: "solid", visibility: "keyboard-only" },
      light,
    );
    assert.equal(
      insetRing,
      `inset 0 0 0 3px ${light.focusRing}, inset 0 0 0 5px var(--vx-backdrop, ${light.canvas})`,
    );
  });

  await it("keeps the weights of variable fonts exact and tokenizes code lines", () => {
    const resolver = new FontWeightStyleResolver();
    assert.equal(resolver.resolve(400), 400);
    assert.equal(resolver.resolve(450), 450);
    assert.equal(resolver.resolve(510), 510);
    assert.equal(resolver.resolve(0), 1);
    assert.equal(resolver.resolve(1200), 1000);

    assert.deepEqual(CodeTokenizer.tokenizeCodeLine("", "ts"), []);
    assert.deepEqual(CodeTokenizer.tokenizeCodeLine("plain text"), [
      { kind: "plain", value: "plain text" },
    ]);

    const tsTokens = CodeTokenizer.tokenizeCodeLine("const count: number = 42; // ok", "ts");
    assert.ok(tsTokens.some((token) => token.kind === "keyword" && token.value === "const"));
    assert.ok(tsTokens.some((token) => token.kind === "type" && token.value === "number"));
    assert.ok(tsTokens.some((token) => token.kind === "number" && token.value === "42"));
    assert.ok(tsTokens.some((token) => token.kind === "comment" && token.value === "// ok"));

    const cssTokens = CodeTokenizer.tokenizeCodeLine("color: #2563eb; /* brand */", "css");
    assert.ok(cssTokens.some((token) => token.kind === "type" && token.value === "color"));
    assert.ok(cssTokens.some((token) => token.kind === "number" && token.value === "#2563eb"));
    assert.ok(cssTokens.some((token) => token.kind === "comment"));

    const htmlTokens = CodeTokenizer.tokenizeCodeLine('<button type="submit">Go</button>', "html");
    assert.ok(htmlTokens.some((token) => token.kind === "keyword" && token.value === "button"));
    assert.ok(htmlTokens.some((token) => token.kind === "type" && token.value === "type"));
    assert.ok(htmlTokens.some((token) => token.kind === "string" && token.value === '"submit"'));
  });

  await it("manages ref-counted BodyScrollLockController and Shadow DOM composedPath/activeElement helpers", () => {
    const env = DomTestController.createDomEnv();
    try {
      env.document.body.style.overflow = "auto";
      const release1 = BodyScrollLockController.acquire();
      const release2 = BodyScrollLockController.acquire();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 2);
      assert.equal(env.document.body.style.overflow, "hidden");
      assert.equal(env.document.body.style.overscrollBehavior, "none");

      release1();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 1);
      release2();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 0);
      assert.equal(env.document.body.style.overflow, "auto");

      const host = env.document.createElement("div");
      const innerBtn = env.document.createElement("button");
      host.append(innerBtn);
      env.document.body.append(host);
      const path = DomInteractionController.getEventPath({
        target: innerBtn,
        currentTarget: host,
        composedPath: (): readonly unknown[] => [innerBtn, host, env.document.body],
      });
      assert.equal(path.includes(host), true);
      innerBtn.focus();
      assert.equal(DomInteractionController.getActiveElement(host), innerBtn);
    } finally {
      env.dispose();
    }
  });

  await it("reads the height of a row from its lines of text and its padding", () => {
    const tokens = compileTestTokens();
    assert.equal(RowHeightStyleResolver.resolve(tokens, ["md"], "3"), 24 + 2 * 12);
    assert.equal(RowHeightStyleResolver.resolve(tokens, ["sm", "xs"], "2"), 20 + 16 + 2 * 8);
    assert.equal(RowHeightStyleResolver.resolve(tokens, ["sm"], "unknown"), 20);
  });

  await it("fills a container without switching off its stretching, unless given a height", () => {
    assert.deepEqual(FillHeightStyleResolver.resolve(undefined), {
      minHeight: "100%",
      maxHeight: "100%",
    });
    assert.deepEqual(FillHeightStyleResolver.resolve({ width: 200 }), {
      minHeight: "100%",
      maxHeight: "100%",
    });
    assert.deepEqual(FillHeightStyleResolver.resolve({ height: 480 }), {});
  });

  await it("reserves the width of the longest line number at every text size", () => {
    const short = LineNumberStyleResolver.resolve(8, 14, 12);
    assert.equal(short.minWidth, "calc(2ch + 12px)");
    assert.equal(short.minWidth, LineNumberStyleResolver.resolve(99, 14, 12).minWidth);
    const long = LineNumberStyleResolver.resolve(1200, 14, 12);
    assert.equal(long.minWidth, "calc(4ch + 12px)");
    const enlarged = LineNumberStyleResolver.resolve(1200, 24, 12);
    assert.ok(Number(short.flexBasis) < Number(long.flexBasis));
    assert.ok(Number(long.flexBasis) < Number(enlarged.flexBasis));
  });

  await it("resolves layout spacing from pixels, steps, sizes, and CSS lengths", () => {
    const { spacing } = compileTestTokens();
    assert.equal(SpacingValueResolver.resolve(undefined, spacing), undefined);
    assert.equal(SpacingValueResolver.resolve(10, spacing), 10);
    assert.equal(SpacingValueResolver.resolve("3", spacing), 12);
    assert.deepEqual(
      ["xs", "sm", "md", "lg", "xl", "2xl"].map((size) =>
        SpacingValueResolver.resolve(size, spacing),
      ),
      [4, 8, 16, 24, 32, 48],
    );
    assert.equal(SpacingValueResolver.resolve("1rem", spacing), "1rem");
    assert.equal(SpacingValueResolver.resolvePixels("1rem", spacing), undefined);
    assert.equal(SpacingValueResolver.resolvePixels("10px", spacing), 10);
  });

  await it("scales count and axis text with the brand's text size", () => {
    const sizes = [12, 16, 22].map((baseSize) =>
      MicroTextStyleResolver.resolveFontSize(
        TokenCompilerController.compile(ConfigController.resolve({ typography: { baseSize } })),
      ),
    );
    const [small, regular, large] = sizes;
    assert.ok(small !== undefined && regular !== undefined && large !== undefined);
    assert.ok(small >= 9 && small < regular && regular < large, sizes.join(", "));
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({ typography: { baseSize: 22 } }),
    );
    assert.ok(MicroTextStyleResolver.resolvePillHeight(tokens, 18) > large);
  });

  await it("counts the items that fit next to the button for the others", () => {
    assert.equal(countInRoom([], 500), 0);
    assert.equal(countInRoom([100, 100, 100], 320), 3);
    // All three need 320px, so the last one makes room for the button.
    assert.equal(countInRoom([100, 100, 100], 319), 2);
    assert.equal(countInRoom([100, 100, 100], 259), 1);
    assert.equal(countInRoom([100, 100, 100], 20), 1);
    // Widths are rounded, and may come out slightly wider than their container.
    assert.equal(countInRoom([100.2, 100.1], 210), 2);
  });

  await it("counts no item that would be cut to less than its smallest width", () => {
    assert.equal(countInRoom([100, 100], 120, 60), 1);
    assert.equal(countInRoom([100, 100], 109, 60), 0);
    assert.equal(countInRoom([40, 100], 90, 60), 1);
    // A single item needs no button beside it.
    assert.equal(countInRoom([100], 60, 60), 1);
    assert.equal(countInRoom([100], 59, 60), 0);
  });

  await it("gives controls a width of their own that a narrow container can take back", () => {
    assert.deepEqual(FittedWidthStyleResolver.resolve(240), {
      width: "min(240px, 100%)",
      maxWidth: "100%",
    });
  });

  await it("lets the content of a frame with a ratio grow instead of taking a percentage", () => {
    const { CONTENT, FRAME } = RatioFrameStyleResolver;
    assert.deepEqual(FRAME, { display: "flex", flexDirection: "column" });
    assert.deepEqual(CONTENT, { flex: 1, alignSelf: "stretch", minHeight: 0 });
  });

  await it("cuts off what a folding row holds only while the row moves", () => {
    const base = { flexShrink: 0, minWidth: 0, minHeight: 0 };
    assert.deepEqual(FoldStyleResolver.resolveInner(false), { ...base, overflow: "hidden" });
    assert.deepEqual(FoldStyleResolver.resolveInner(true), { ...base, overflow: "visible" });
  });

  await it("estimates how wide the longest word of a text is", () => {
    assert.equal(estimateWordWidth("Out for delivery", 10), 48);
    assert.equal(estimateWordWidth("Check-in", 10), 30);
    // Lines can end between Chinese letters.
    assert.equal(estimateWordWidth("订单已发货", 10), 10);
    assert.equal(estimateWordWidth("", 10), 0);
    assert.equal(estimateWordWidth(undefined, 10), 0);
  });

  await it("finds the element of a row under a pointer, or else the closest one", () => {
    const row = [placeAt(0, 30), null, placeAt(40, 100), placeAt(140, 0)];
    assert.deepEqual(
      [10, 60, 34, 36, 300, -50].map((clientX) => findClosestNodeIndex(row, clientX)),
      [0, 2, 0, 2, 2, 0],
    );
    assert.equal(findClosestNodeIndex([], 10), -1);
  });

  await it("keeps plain labels on one line, unless the control lets them wrap", () => {
    assert.equal(ControlLabelStyleResolver.resolveLineLimit("Save"), 1);
    assert.equal(ControlLabelStyleResolver.resolveLineLimit(["Page ", 2]), 1);
    assert.equal(ControlLabelStyleResolver.resolveLineLimit("Save", { whiteSpace: "nowrap" }), 1);
    assert.equal(
      ControlLabelStyleResolver.resolveLineLimit("Save", { whiteSpace: "normal" }),
      undefined,
    );
    assert.equal(ControlLabelStyleResolver.resolveLineLimit(createElement("i")), undefined);
  });

  await it("finds options by the characters typed in a row", () => {
    const typeahead = new OptionTypeaheadController();
    const labels = ["Newark", "New York", "Paris"];
    assert.equal(typeahead.isTyping(), false);
    assert.equal(typeahead.findMatch(labels, "p"), 2);
    assert.equal(typeahead.isTyping(), true);
    typeahead.reset();
    assert.deepEqual(
      ["n", "e", "w", " "].map((key) => typeahead.findMatch(labels, key)),
      [0, 0, 0, 1],
    );
    // Another list starts over.
    assert.equal(typeahead.findMatch(["Oslo", "Rome"], "r"), 1);

    assert.equal(OptionTypeaheadController.isCharacter({ key: "é" }), true);
    assert.equal(OptionTypeaheadController.isCharacter({ key: "Enter" }), false);
    assert.equal(OptionTypeaheadController.isCharacter({ key: "c", metaKey: true }), false);
  });

  await it("puts small shapes on the middle of the first line of text", () => {
    // A shape lower than the line moves down, one that is higher moves the text down instead.
    assert.deepEqual(FirstLineStyleResolver.resolveShape(24, 20), { marginBlock: 2 });
    assert.deepEqual(FirstLineStyleResolver.resolveText(24, 20), { marginTop: 0 });
    assert.deepEqual(FirstLineStyleResolver.resolveShape(20, 24), { marginBlock: 0 });
    assert.deepEqual(FirstLineStyleResolver.resolveText(20, 24), { marginTop: 2 });

    // In a frame with padding a higher button reaches evenly into the padding.
    assert.deepEqual(FirstLineStyleResolver.resolveInFrame(20, 28), { marginBlock: -4 });
    assert.deepEqual(FirstLineStyleResolver.resolveInFrame(20, 18), { marginBlock: 1 });
  });

  await it("splits a style between the box that is placed and the box that is painted", () => {
    const split = BoxStyleResolver.split({
      flex: 1,
      marginTop: 8,
      visibility: "hidden",
      minWidth: undefined,
      padding: 4,
      color: "red",
    });
    assert.deepEqual(split, {
      outer: { flex: 1, marginTop: 8, visibility: "hidden" },
      fill: { flexGrow: 1 },
      surface: { padding: 4, color: "red" },
    });
    assert.deepEqual(BoxStyleResolver.split({ width: "50%", height: "100%" }).fill, {
      width: "100%",
      height: "100%",
    });
    // Between two edges, a box is as wide as the room that they leave.
    assert.deepEqual(BoxStyleResolver.split({ position: "absolute", left: 0, right: 0 }).fill, {
      flexGrow: 1,
    });
    assert.deepEqual(BoxStyleResolver.split({ position: "absolute", left: 0 }).fill, {});
    assert.deepEqual(BoxStyleResolver.split({ display: "none" }).outer, { display: "none" });
    assert.deepEqual(BoxStyleResolver.split({ display: "flex" }).surface, { display: "flex" });
    assert.deepEqual(BoxStyleResolver.split(undefined), { outer: {}, fill: {}, surface: {} });
  });

  await it("splits a style between the outermost box and a surface that covers it", () => {
    const split = PaintStyleResolver.split({
      width: 200,
      padding: 4,
      color: "#fff",
      backgroundColor: "#0b1f4b",
      borderWidth: undefined,
      borderTopLeftRadius: 8,
      boxShadow: "none",
    });
    assert.deepEqual(split, {
      outer: { width: 200, padding: 4 },
      paint: {
        color: "#fff",
        backgroundColor: "#0b1f4b",
        borderTopLeftRadius: 8,
        boxShadow: "none",
      },
      corners: { borderTopLeftRadius: 8 },
      fill: "#0b1f4b",
    });
    // Texts can only suit a color that can be read.
    assert.equal(PaintStyleResolver.split({ backgroundColor: "var(--brand)" }).fill, undefined);
    assert.deepEqual(PaintStyleResolver.split(undefined).paint, {});

    // As in CSS, a width for all sides replaces the one line that a bar draws.
    const bar = PaintStyleResolver.apply(
      { gap: 8, borderWidth: 0, borderTopWidth: 1 },
      { borderWidth: 3 },
    );
    assert.deepEqual(Object.entries(bar), [
      ["gap", 8],
      ["borderTopWidth", 1],
      ["borderWidth", 3],
    ]);
  });

  await it("takes margins off the width of a component that fills its container", () => {
    assert.equal(widthWith({}), "100%");
    assert.equal(widthWith({ marginTop: 12, marginBlock: 4 }), "100%");
    assert.equal(widthWith({ margin: 12 }), "calc(100% - 12px - 12px)");
    assert.equal(widthWith({ margin: 12, marginInlineEnd: 0 }), "calc(100% - 12px)");
    assert.equal(widthWith({ marginInline: -16 }), "calc(100% - -16px - -16px)");
    assert.equal(widthWith({ marginLeft: "2rem", marginRight: "auto" }), "calc(100% - 2rem)");
  });

  await it("keeps a given width next to other content, but not beyond the container", () => {
    assert.deepEqual(FittedWidthStyleResolver.resolveGiven(80), {
      width: 80,
      maxWidth: "100%",
      flexShrink: 0,
    });
    assert.equal(FittedWidthStyleResolver.resolveGiven("4.5rem").flexShrink, 0);
    assert.deepEqual(FittedWidthStyleResolver.resolveGiven("50%"), {
      width: "50%",
      maxWidth: "100%",
    });
  });

  await it("sizes the frame of a dialog, and the height of its panel", () => {
    const own = { width: "100%", maxWidth: 540, maxHeight: "90dvh" };
    const split = (style?: PrimitiveStyle): object => PanelSizeStyleResolver.split({ style, own });

    assert.deepEqual(split(), {
      frame: { width: "100%", maxWidth: 540 },
      panel: { maxHeight: "90dvh" },
    });
    // A given width counts more than the one of the dialog, but not more than the window.
    assert.deepEqual(split({ width: 700, color: "red" }), {
      frame: { width: 700, maxWidth: "100%" },
      panel: { maxHeight: "90dvh", color: "red" },
    });
    assert.deepEqual(split({ maxWidth: 800, margin: 30 }), {
      frame: { margin: 30, width: "calc(100% - 30px - 30px)", maxWidth: 800 },
      panel: { maxHeight: "90dvh" },
    });
    assert.deepEqual(split({ width: 700, maxWidth: 300, minWidth: 200 }), {
      frame: { width: 300, minWidth: "min(200px, 100%)", maxWidth: "100%" },
      panel: { maxHeight: "90dvh" },
    });
    assert.deepEqual(split({ height: 500, minHeight: "20rem", maxHeight: "none" }), {
      frame: { width: "100%", maxWidth: 540 },
      panel: { height: 500, minHeight: "min(20rem, 90dvh)", maxHeight: "90dvh" },
    });
    // The frame of a drawer is as high as the window, so its height belongs there too.
    assert.deepEqual(
      PanelSizeStyleResolver.split({
        style: { height: 300, padding: 8 },
        own: { width: 380, maxWidth: "100%", height: "100%", maxHeight: "100%" },
        isFrameHigh: true,
      }),
      {
        frame: { width: 380, maxWidth: "100%", height: 300, maxHeight: "100%" },
        panel: { padding: 8 },
      },
    );
  });

  await it("lets a part that scrolls reach the edges of its panel", () => {
    const padded = reachIn({ paddingInline: "1rem 24px", paddingBlock: 20, gap: 16 });
    assert.deepEqual(
      [padded.marginTop, padded.marginRight, padded.marginBottom, padded.marginLeft],
      [-8, -16, -20, -24],
    );
    assert.deepEqual([padded.paddingTop, padded.scrollPaddingBottom], [8, 20]);
    // Not farther than the gap to a header, and as far as a wide focus ring needs.
    assert.equal(reachIn({ padding: 20, gap: 4 }).paddingTop, 4);
    assert.equal(reachIn({ padding: 20, gap: 16 }, 12).paddingTop, 12);
    // Only the browser knows how long this one is, so the ring gets the room that it needs.
    assert.equal(reachIn({ padding: "5vw", gap: 16 }).paddingLeft, 8);
    assert.equal(reachIn({}).paddingLeft, 0);
  });

  await it("folds the margins of a row along with it", () => {
    const style = { marginTop: 8, marginInline: 4 };
    assert.equal(FoldStyleResolver.resolveOuter(true, style), style);
    assert.deepEqual(FoldStyleResolver.resolveOuter(false, style), {
      marginTop: 0,
      marginBottom: 0,
      marginInline: 4,
    });
  });
});
