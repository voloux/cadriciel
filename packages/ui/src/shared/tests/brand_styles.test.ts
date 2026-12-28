import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController } from "@voloux/ui/config";
import {
  ColorSpaceController,
  ContrastGuardModel,
  TokenCompilerController,
} from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonFillResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  HeadingTextStyleResolver,
  InputSurfaceStyleResolver,
  PillRadiusResolver,
  SegmentedStyleResolver,
  UiLabelStyleResolver,
} from "../../../dist/shared/index.js";

import type { PartialVolouxConfig } from "@voloux/ui/config";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

function compile(overrides: PartialVolouxConfig = {}): CompiledTokenSet {
  return TokenCompilerController.compile(
    ConfigController.resolve(
      ConfigController.merge(
        {
          version: "1.0",
          preset: "flat",
          palette: { brand: "#2563EB", neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 8 },
        },
        overrides,
      ),
    ),
  );
}

function compileBorder(width: number): CompiledTokenSet {
  return compile({ surface: { border: { width } } });
}

await describe("@voloux/ui/shared brand styles", async () => {
  await it("reads configured radii in px and rem and keeps the component radius without one", () => {
    const configured = compile({
      defaults: { tokens: { cardRadius: "20px", modalRadius: "1.5rem", popoverRadius: "0" } },
    });
    assert.equal(ComponentTokenOverrideResolver.resolveRadius(configured, "cardRadius", 4), 20);
    assert.equal(ComponentTokenOverrideResolver.resolveRadius(configured, "modalRadius", 4), 24);
    assert.equal(ComponentTokenOverrideResolver.resolveRadius(configured, "popoverRadius", 4), 0);
    assert.equal(ComponentTokenOverrideResolver.resolveRadius(configured, "toastRadius", 4), 4);
  });

  await it("draws lines in the configured border width and at least as a hairline", () => {
    assert.equal(BorderStyleResolver.resolveWidth(compileBorder(0)), 1);
    assert.equal(BorderStyleResolver.resolveWidth(compileBorder(3)), 3);

    // A thick border must leave room for the mark inside of a check box.
    assert.equal(BorderStyleResolver.resolveControlWidth(compileBorder(3), 40), 3);
    assert.equal(BorderStyleResolver.resolveControlWidth(compileBorder(8), 20), 3);
    assert.equal(BorderStyleResolver.capFrameWidth(compileBorder(8), 20), 3);
    assert.equal(BorderStyleResolver.capFrameWidth(compileBorder(0), 20), undefined);
    assert.equal(BorderStyleResolver.capFrameWidth(compileBorder(2), 20), undefined);
  });

  await it("draws lines in the color of the text when the brand asks for it", () => {
    const plain = compile();
    assert.equal(BorderStyleResolver.resolveColor(plain, plain.light, "#123456"), "#123456");
    assert.equal(
      BorderStyleResolver.resolveControlColor(plain, plain.light),
      plain.light.borderStrong,
    );

    const inked = compile({ surface: { border: { colorMode: "foreground" } } });
    assert.deepEqual(BorderStyleResolver.resolve(inked, inked.dark, "#123456"), {
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: inked.dark.foreground,
    });

    const colored = compile({ color: { borderStrong: { light: "#C0392B" } } });
    assert.equal(
      BorderStyleResolver.resolveControlColor(colored, colored.light),
      colored.light.borderStrong,
    );
  });

  await it("outlines solid buttons only where the brand outlines shapes in its text color", () => {
    const plain = compileBorder(2);
    assert.deepEqual(BorderStyleResolver.resolveSolid(plain, plain.light), { borderWidth: 0 });

    const inked = compile({ surface: { border: { colorMode: "foreground", width: 2 } } });
    assert.deepEqual(BorderStyleResolver.resolveSolid(inked, inked.light), {
      borderWidth: 2,
      borderStyle: "solid",
      borderColor: inked.light.foreground,
    });

    const borderless = compile({ surface: { border: { colorMode: "foreground", width: 0 } } });
    assert.deepEqual(BorderStyleResolver.resolveSolid(borderless, borderless.light), {
      borderWidth: 0,
    });
  });

  await it("cases button labels by their own setting and then by the one for all labels", () => {
    const uppercase = { textTransform: "uppercase", letterSpacing: "0.04em" };
    const buttons = compile({ defaults: { button: { textTransform: "uppercase" } } }).config;
    assert.deepEqual(UiLabelStyleResolver.resolveButton(buttons), uppercase);
    assert.deepEqual(UiLabelStyleResolver.resolve(buttons), {});

    const labels = compile({ typographyScale: { uiTransform: "uppercase" } }).config;
    assert.deepEqual(UiLabelStyleResolver.resolveButton(labels), uppercase);
    assert.deepEqual(UiLabelStyleResolver.resolveBadge(labels), uppercase);
    assert.deepEqual(UiLabelStyleResolver.resolveButton(compile().config), {});

    const badges = compile({ defaults: { badge: { textTransform: "uppercase" } } }).config;
    assert.deepEqual(UiLabelStyleResolver.resolveBadge(badges), uppercase);
    assert.deepEqual(UiLabelStyleResolver.resolveButton(badges), {});
  });

  await it("scales a configured radius for parts drawn on another step of the radius scale", () => {
    const plain = compile();
    assert.equal(
      ComponentTokenOverrideResolver.resolvePartRadius(plain, "cardRadius", "sm"),
      plain.radii.sm,
    );

    const configured = compile({ defaults: { tokens: { cardRadius: "24px" } } });
    assert.equal(
      ComponentTokenOverrideResolver.resolvePartRadius(configured, "cardRadius", "lg"),
      24,
    );
    assert.equal(
      ComponentTokenOverrideResolver.resolvePartRadius(configured, "cardRadius", "sm"),
      Math.round((24 * configured.radii.sm) / configured.radii.lg),
    );

    const square = compile({
      geometry: { radiusBase: 0 },
      defaults: { tokens: { cardRadius: "12px" } },
    });
    assert.equal(ComponentTokenOverrideResolver.resolvePartRadius(square, "cardRadius", "sm"), 12);
  });

  await it("shapes compact buttons and fields like Button and TextField", () => {
    const pill = compile({ defaults: { button: { shape: "pill" }, input: { shape: "sharp" } } });
    assert.equal(ButtonRadiusResolver.resolve(pill, "sm"), pill.radii.full);
    assert.equal(InputSurfaceStyleResolver.resolvePartRadius(pill, "sm"), 0);

    const rounded = compile({ defaults: { button: { shape: "rounded" } } });
    assert.equal(ButtonRadiusResolver.resolve(rounded, "sm"), rounded.radii.sm);

    // The exact radius is the more specific setting, so it wins over the shape keyword.
    const exact = compile({
      defaults: { button: { shape: "pill" }, tokens: { buttonRadius: "6px" } },
    });
    assert.equal(ButtonRadiusResolver.resolve(exact), 6);
  });

  await it("keeps round buttons, badges, and chips round until the brand shapes them", () => {
    const plain = compile();
    assert.equal(ButtonRadiusResolver.resolveRound(plain), plain.radii.full);
    assert.equal(PillRadiusResolver.resolveBadge(plain), plain.radii.full);
    assert.equal(PillRadiusResolver.resolveChip(plain), plain.radii.full);

    const sharp = compile({ defaults: { button: { shape: "sharp" }, badge: { shape: "sharp" } } });
    assert.equal(ButtonRadiusResolver.resolveRound(sharp), 0);
    assert.equal(PillRadiusResolver.resolveBadge(sharp), 0);
    assert.equal(PillRadiusResolver.resolveChip(sharp), sharp.radii.full);

    const soft = compile({
      defaults: { tokens: { buttonRadius: "6px" }, chip: { shape: "rounded" } },
    });
    assert.equal(ButtonRadiusResolver.resolveRound(soft), 6);
    assert.equal(PillRadiusResolver.resolveChip(soft), soft.radii.sm);
  });

  await it("applies buttonBg to the primary button only and keeps its label readable", () => {
    const guard = new ContrastGuardModel("standard");
    for (const buttonBg of ["#FFE600", "#111827", "#FFFFFF", "#7C3AED"]) {
      const tokens = compile({ defaults: { tokens: { buttonBg } } });
      const base = {
        tokens,
        schemeTokens: tokens.light,
        emphasis: "solid",
        tone: "brand",
        hasExplicitTone: false,
      } as const;
      const rest = ButtonFillResolver.resolve({ ...base, state: "rest" });
      const hover = ButtonFillResolver.resolve({ ...base, state: "hover" });
      assert.equal(rest.backgroundColor, buttonBg);
      assert.notEqual(hover.backgroundColor, rest.backgroundColor, `${buttonBg} reacts to hover`);
      for (const style of [rest, hover]) {
        assert.ok(style.color !== undefined && style.backgroundColor !== undefined);
        assert.ok(guard.passes(style.color, style.backgroundColor), `${buttonBg} is readable`);
      }

      const danger = { ...base, tone: "danger", hasExplicitTone: true, state: "rest" } as const;
      assert.deepEqual(ButtonFillResolver.resolve(danger), {});
      const outline = { ...base, emphasis: "outline", state: "rest" } as const;
      assert.deepEqual(ButtonFillResolver.resolve(outline), {});
    }
  });

  await it("styles titles with the heading role and labels with the ui transform", () => {
    const tokens = compile({
      typographyScale: {
        fontFamily: { display: ["Fraunces"] },
        roles: { heading: "display" },
        headingLetterSpacing: -0.03,
        headingTransform: "uppercase",
        textWrapHeadings: "wrap",
        uiTransform: "uppercase",
      },
    });
    const title = HeadingTextStyleResolver.resolve(tokens.config, tokens.typography.lg);
    assert.equal(title.fontFamily, "Fraunces");
    assert.equal(title.letterSpacing, "-0.03em");
    assert.equal(title.textTransform, "uppercase");
    assert.equal(title.textWrap, "wrap");
    assert.equal(UiLabelStyleResolver.resolve(tokens.config).textTransform, "uppercase");
    assert.deepEqual(UiLabelStyleResolver.resolve(compile().config), {});
  });

  await it("keeps the other segments readable in a recessed header", () => {
    const { config, light } = compile({
      color: {
        canvas: { light: "#e2e9f2" },
        surfaceRecessed: { light: "#ccd5df" },
        foregroundMuted: { light: "#6b6357" },
      },
    });
    const guard = new ContrastGuardModel(config.color.contrast);
    const ink = SegmentedStyleResolver.resolveInactiveColor(config.color.contrast, light);
    for (const backdrop of [light.canvas, light.surface, light.surfaceRecessed]) {
      const track = ColorSpaceController.compositeOver(
        SegmentedStyleResolver.resolveTrackColor(light),
        backdrop,
      );
      assert.ok(guard.passes(ink, track), `${ink} on ${track}`);
    }
  });

  await it("draws one selected segment and nests its corners in the track", () => {
    const tokens = compile({ defaults: { tokens: { buttonRadius: "12px" } } });
    const segmented = SegmentedStyleResolver.resolve({
      tokens,
      schemeTokens: tokens.light,
      reducedMotion: true,
    });
    assert.equal(segmented.trackStyle.borderRadius, 12);
    assert.equal(segmented.indicatorStyle.borderRadius, 9);

    const selected = segmented.resolveSegmentStyle({ selected: true });
    assert.equal(selected.backgroundColor, tokens.light.surface);
    const besideIndicator = segmented.resolveSegmentStyle({ selected: true, hasIndicator: true });
    assert.equal(besideIndicator.backgroundColor, "transparent");
    const focused = segmented.resolveSegmentStyle({
      selected: true,
      focusRingShadow: "0 0 0 2px red",
    });
    assert.equal(focused.boxShadow, "0 0 0 2px red");
    const hovered = segmented.resolveSegmentStyle({ selected: false, hovered: true });
    assert.notEqual(hovered.backgroundColor, "transparent");
    assert.equal(selected.transition, undefined);
  });
});
