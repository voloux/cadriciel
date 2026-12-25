import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController } from "@voloux/ui/config";

import { TextScaleResolver, TokenCompilerController } from "../../../dist/tokens/index.js";

import type { CompiledTokenSet } from "../../../dist/tokens/index.js";

const SIZES = [8, 12, 14, 16, 18, 20, 24, 28] as const;

function compileText(baseSize: number): CompiledTokenSet {
  return TokenCompilerController.compile(
    ConfigController.resolve({ preset: "elevated", typography: { baseSize } }),
  );
}

await describe("TextScaleResolver", async () => {
  await it("keeps every size at the reference text size of 16px", () => {
    const tokens = compileText(16);
    for (const size of SIZES) {
      assert.equal(TextScaleResolver.resolve(tokens, size), size);
      assert.equal(TextScaleResolver.resolveRoom(tokens, size), size);
    }
  });

  await it("grows and shrinks with the text in even steps, so that centered parts stay on whole pixels", () => {
    const large = compileText(22);
    assert.deepEqual(
      [12, 14, 16, 20, 24].map((size) => TextScaleResolver.resolve(large, size)),
      [16, 20, 22, 28, 34],
    );
    for (const baseSize of [10, 12, 14, 18, 22, 32]) {
      const tokens = compileText(baseSize);
      const textSize = tokens.typography.md.fontSize;
      for (const size of SIZES) {
        const scaled = TextScaleResolver.resolve(tokens, size);
        assert.equal(Math.abs(scaled - size) % 2, 0, `${size}px at ${baseSize}px keeps its parity`);
        assert.ok(
          Math.abs(scaled - (size * textSize) / 16) <= 1 || scaled === Math.min(size, 10),
          `${size}px at ${baseSize}px is ${scaled}px`,
        );
      }
    }
  });

  await it("keeps small parts recognizable and boxes with content at their designed size", () => {
    const small = compileText(10);
    assert.equal(TextScaleResolver.resolve(small, 12), 10);
    assert.equal(TextScaleResolver.resolve(small, 8), 8);
    assert.equal(TextScaleResolver.resolve(small, 24), 18);
    assert.equal(TextScaleResolver.resolveRoom(small, 24), 24);
    assert.equal(TextScaleResolver.resolveRoom(compileText(22), 24), 34);
  });
});
