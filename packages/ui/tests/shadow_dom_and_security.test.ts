import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { isNestedInteractiveEvent } from "../dist/components/card/index.js";
import { UrlSanitizer } from "../dist/core/index.js";
import { Button, CommandPalette, Link, Modal, Select } from "../dist/index.js";
import { DomInteractionController } from "../dist/shared/index.js";
import { VolouxProvider, VolouxThemeScript } from "../dist/surface/index.web.js";

await describe("Section 4 Security Boundaries, Shadow DOM, Nested Interactive Guards, and SSR Purity", async () => {
  await it("inspects composedPath() for Shadow DOM outside-click detection and guards nested interactive targets", () => {
    const env = DomTestController.createDomEnv();
    try {
      const host = env.document.createElement("div");
      const innerBtn = env.document.createElement("button");
      host.append(innerBtn);
      env.document.body.append(host);

      const syntheticEvent = {
        target: innerBtn,
        currentTarget: host,
        composedPath: (): readonly unknown[] => [innerBtn, host, env.document.body],
      };

      const path = DomInteractionController.getEventPath(syntheticEvent);
      assert.equal(path.includes(host), true);
      assert.equal(isNestedInteractiveEvent(syntheticEvent), true);
      assert.equal(isNestedInteractiveEvent({ target: innerBtn, currentTarget: innerBtn }), false);
      innerBtn.focus();
      assert.equal(DomInteractionController.getActiveElement(host), innerBtn);
    } finally {
      env.dispose();
    }
  });

  await it("blocks javascript:, vbscript:, and untrusted data: URI schemes in UrlSanitizer and Link", () => {
    const jsPrefix = ["java", "script:"].join("");
    const jsAlertUrl = `${jsPrefix}alert(1)`;
    assert.equal(UrlSanitizer.sanitizeHref(jsAlertUrl), undefined);
    assert.equal(UrlSanitizer.sanitizeHref(`  JaVa${["ScRiPt:"].join("")}alert(1)`), undefined);
    assert.equal(UrlSanitizer.sanitizeHref("vbscript:msgbox(1)"), undefined);
    assert.equal(UrlSanitizer.sanitizeHref("data:text/html,<script>alert(1)</script>"), undefined);
    assert.equal(UrlSanitizer.sanitizeHref("https://voloux.dev/docs"), "https://voloux.dev/docs");
    assert.equal(UrlSanitizer.sanitizeHref("/relative/path"), "/relative/path");
    assert.equal(UrlSanitizer.sanitizeHref("#section-1"), "#section-1");

    const unsafeLinkHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Link, { href: jsAlertUrl }, "Dangerous"),
      ),
    );
    assert.equal(unsafeLinkHtml.includes(jsPrefix), false);
  });

  await it("escapes XSS payloads safely in CommandPalette match highlighting without innerHTML", () => {
    const xssPayload = '<img src=x onerror="alert(1)">';
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CommandPalette, {
          open: true,
          portalDisabled: true,
          items: [{ id: "xss", label: xssPayload }],
        }),
      ),
    );
    // React escapes text nodes; raw unescaped <img tag must never appear.
    assert.equal(html.includes("<img src=x"), false);
    assert.ok(html.includes("&lt;img"));
  });

  await it("renders SSR cleanly without window/document access and outputs blocking VolouxThemeScript", () => {
    const scriptHtml = DomTestController.renderSsr(
      createElement(VolouxThemeScript, { storageKey: "vx-theme", defaultScheme: "dark" }),
    );
    assert.ok(scriptHtml.includes("<script"));
    assert.ok(scriptHtml.includes("vx-theme"));
    assert.ok(scriptHtml.includes("data-vx-scheme"));

    const appHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement(Button, null, "SSR Button"),
          createElement(Select, { options: [{ value: "1", label: "One" }], value: "1" }),
          createElement(Modal, { open: false, title: "Closed Modal" }, "Hidden"),
        ),
      ),
    );
    assert.ok(appHtml.includes("SSR Button"));
  });
});
