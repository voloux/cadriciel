import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController } from "@voloux/ui/config";

import { CornerRadiusResolver, TokenCompilerController } from "../../../dist/tokens/index.js";

import type { PartialVolouxConfig } from "@voloux/ui/config";

import type { CompiledTokenSet } from "../../../dist/tokens/index.js";

/** Whether a corner of `radius` cuts into content that starts `inline` and `block` pixels inside. */
function cutsInto(radius: number, inline: number, block: number): boolean {
  return inline < radius && block < radius && Math.hypot(radius - inline, radius - block) > radius;
}

function compileRadii(config: PartialVolouxConfig): CompiledTokenSet["radii"] {
  return TokenCompilerController.compile(
    ConfigController.resolve({ preset: "elevated", ...config }),
  ).radii;
}

await describe("CornerRadiusResolver", async () => {
  await it("returns the largest radius that leaves the content alone", () => {
    for (const [inline, block] of [
      [12, 12],
      [20, 20],
      [12, 8],
      [6, 10],
      [3, 3],
    ] as const) {
      const largest = CornerRadiusResolver.fit(9999, inline, block);
      assert.equal(cutsInto(largest, inline, block), false, `${inline} × ${block} is left alone`);
      assert.equal(cutsInto(largest + 1, inline, block), true, `${inline} × ${block} is tight`);
    }
  });

  await it("reads radii with and without a unit and tells when a value is no length", () => {
    for (const value of ["8", "8px", " 8 PX ", "0.5rem", ".5rem"]) {
      assert.equal(CornerRadiusResolver.parse(value), 8, value);
    }
    assert.equal(CornerRadiusResolver.parse("-4px"), 0);
    for (const value of [undefined, "", "50%", "1em", "round"]) {
      assert.equal(CornerRadiusResolver.parse(value), undefined, value);
    }
  });

  await it("keeps a radius that fits and squares the corners of a box without padding", () => {
    assert.equal(CornerRadiusResolver.fit(10, 12), 10);
    assert.equal(CornerRadiusResolver.fit(0, 12), 0);
    assert.equal(CornerRadiusResolver.fit(10, 0), 0);
  });

  await it("limits the radius steps of very round themes by the padding of cards and dialogs", () => {
    const usual = compileRadii({ geometry: { spacingUnit: 4, radiusBase: 20 } });
    assert.deepEqual(
      [usual.xs, usual.sm, usual.md, usual.lg, usual.xl, usual.full],
      [10, 15, 20, 30, 40, 9999],
    );

    const round = compileRadii({ geometry: { spacingUnit: 4, radiusBase: 40 } });
    assert.deepEqual(
      [round.xs, round.sm, round.md, round.lg, round.xl, round.full],
      [20, 30, 40, 40, 68, 9999],
    );

    const extreme = compileRadii({ geometry: { spacingUnit: 6, radiusBase: 9999 } });
    assert.deepEqual([extreme.xs, extreme.lg, extreme.xl, extreme.full], [61, 61, 102, 9999]);

    const capped = compileRadii({
      geometry: { spacingUnit: 4, radiusBase: 40 },
      geometryScale: { borderRadiusCap: 6 },
    });
    assert.deepEqual([capped.xs, capped.lg, capped.xl, capped.full], [6, 6, 6, 6]);
  });
});
