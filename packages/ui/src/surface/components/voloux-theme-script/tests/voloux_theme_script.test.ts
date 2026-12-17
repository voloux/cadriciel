import assert from "node:assert/strict";
import { describe, it } from "node:test";
import vm from "node:vm";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { VolouxThemeScript } from "../../../../../dist/surface/components/voloux-theme-script/index.js";

function executeInitScript(
  scriptContent: string,
  options: { readonly stored: string | null; readonly prefersDark: boolean },
): { readonly attribute: string | null; readonly colorScheme: string } {
  const attrs = new Map<string, string>();
  const docElement = {
    style: { colorScheme: "" },
    setAttribute: (name: string, value: string): void => {
      attrs.set(name, value);
    },
  };
  const sandbox = {
    localStorage: { getItem: (): string | null => options.stored },
    window: { matchMedia: (): { readonly matches: boolean } => ({ matches: options.prefersDark }) },
    document: { documentElement: docElement },
  };
  vm.runInNewContext(scriptContent, sandbox);
  const firstAttr = attrs.values().next().value ?? null;
  return { attribute: firstAttr, colorScheme: docElement.style.colorScheme };
}

await describe("VolouxThemeScript", async () => {
  await it("renders script tag with nonce and default or custom options", () => {
    const defaultHtml = DomTestController.renderSsr(createElement(VolouxThemeScript, {}));
    assert.ok(defaultHtml.includes("<script"));
    assert.ok(defaultHtml.includes('data-vx-theme-init="true"'));
    assert.ok(defaultHtml.includes("voloux-scheme"));
    assert.ok(defaultHtml.includes("data-vx-scheme"));

    const customHtml = DomTestController.renderSsr(
      createElement(VolouxThemeScript, {
        storageKey: "custom-theme-key",
        defaultScheme: "dark",
        attribute: "data-custom-scheme",
        nonce: "csp-nonce-xyz",
      }),
    );
    assert.ok(customHtml.includes('nonce="csp-nonce-xyz"'));
    assert.ok(customHtml.includes("custom-theme-key"));
    assert.ok(customHtml.includes("data-custom-scheme"));
  });

  await it("resolves persisted scheme, default fallback, and OS system preference when executed", () => {
    const html = DomTestController.renderSsr(createElement(VolouxThemeScript, {}));
    const match = /<script[^>]*>([\s\S]*?)<\/script>/.exec(html);
    const code = match?.[1];
    assert.ok(code !== undefined && code.length > 0);

    const fromStorage = executeInitScript(code, { stored: "dark", prefersDark: false });
    assert.equal(fromStorage.attribute, "dark");
    assert.equal(fromStorage.colorScheme, "dark");

    const fromSystemDark = executeInitScript(code, { stored: null, prefersDark: true });
    assert.equal(fromSystemDark.attribute, "dark");
    assert.equal(fromSystemDark.colorScheme, "dark");

    const fromSystemLight = executeInitScript(code, { stored: "invalid", prefersDark: false });
    assert.equal(fromSystemLight.attribute, "light");
    assert.equal(fromSystemLight.colorScheme, "light");
  });
});
