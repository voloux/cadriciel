import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { isComposingKeyEvent, UnicodeTextHelper } from "../dist/core/index.js";
import { arMessages } from "../dist/i18n/constants/ar_messages.js";
import { deMessages } from "../dist/i18n/constants/de_messages.js";
import { enMessages } from "../dist/i18n/constants/en_messages.js";
import { esMessages } from "../dist/i18n/constants/es_messages.js";
import { frMessages } from "../dist/i18n/constants/fr_messages.js";
import { heMessages } from "../dist/i18n/constants/he_messages.js";
import { jaMessages } from "../dist/i18n/constants/ja_messages.js";
import { koMessages } from "../dist/i18n/constants/ko_messages.js";
import { ptMessages } from "../dist/i18n/constants/pt_messages.js";
import { zhMessages } from "../dist/i18n/constants/zh_messages.js";
import { Avatar, CodeBlock, DiffViewer, InlineCode, Kbd, Tabs, TextField } from "../dist/index.js";
import { VolouxProvider } from "../dist/surface/index.web.js";

await describe("3.9 i18n Bundles, RTL Mirroring, IME Composition Safety, Unicode Graphemes, and translate='no'", async () => {
  await it("ships complete message bundles for all 10 locales with identical keys", () => {
    const baseKeys = Object.keys(enMessages).toSorted();
    const bundles = [
      enMessages,
      esMessages,
      frMessages,
      deMessages,
      jaMessages,
      zhMessages,
      arMessages,
      heMessages,
      ptMessages,
      koMessages,
    ];
    for (const bundle of bundles) {
      assert.deepEqual(Object.keys(bundle).toSorted(), baseKeys);
      for (const value of Object.values(bundle)) {
        const entry: unknown = value;
        assert.equal(typeof entry, "string");
        if (typeof entry === "string") {
          assert.ok(entry.length > 0);
        }
      }
    }
  });

  await it("mirrors horizontal arrow-key navigation automatically under dir='rtl'", () => {
    const selected: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(Tabs, {
          testId: "rtl-tabs",
          items: [
            { value: "first", label: "First", content: "One" },
            { value: "second", label: "Second", content: "Two" },
          ],
          defaultValue: "first",
          onChange: (val) => {
            selected.push(val);
          },
        }),
      ),
    );
    try {
      const tabs = tree.queryAll('[role="tab"]');
      assert.equal(tabs.length, 2);
      const firstTab = tabs[0];
      assert.ok(firstTab !== undefined);
      // In RTL, ArrowLeft advances to the next tab ("second").
      DomTestController.dispatchKey(firstTab, "ArrowLeft");
      assert.equal(selected.at(-1), "second");
    } finally {
      tree.unmount();
    }
  });

  await it("detects IME composition events so Enter/Escape do not prematurely submit or close", () => {
    assert.equal(isComposingKeyEvent({ key: "Enter", isComposing: true }), true);
    assert.equal(isComposingKeyEvent({ key: "Process", isComposing: false }), true);
    assert.equal(isComposingKeyEvent({ key: "Enter", keyCode: 229 }), true);
    assert.equal(isComposingKeyEvent({ key: "Enter", isComposing: false, keyCode: 13 }), false);
  });

  await it("counts Unicode grapheme clusters accurately for emoji and combining marks and renders Avatar initials safely", () => {
    // Family emoji is 1 grapheme cluster despite UTF-16 length > 1.
    const familyEmoji = "👨‍👩‍👧‍👦";
    assert.ok(familyEmoji.length > 1);
    assert.equal(UnicodeTextHelper.countGraphemes(familyEmoji), 1);
    assert.equal(UnicodeTextHelper.countGraphemes("café"), 4);

    const avatarHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Avatar, { name: "👩‍💻 Ada", size: "md" }),
      ),
    );
    assert.ok(avatarHtml.includes("👩‍💻"));

    const fieldHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextField, {
          value: `${familyEmoji}a`,
          maxLength: 10,
          showCharacterCount: true,
        }),
      ),
    );
    assert.ok(fieldHtml.includes("2/10"));
  });

  await it("sets translate='no' on Kbd, InlineCode, CodeBlock, and DiffViewer", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement(Kbd, { keys: ["⌘", "K"] }),
          createElement(InlineCode, null, "const x = 1;"),
          createElement(CodeBlock, { code: "return true;", language: "ts" }),
          createElement(DiffViewer, { before: "a\n", after: "b\n" }),
        ),
      ),
    );
    const matches = html.match(/translate="no"/g) ?? [];
    assert.ok(
      matches.length >= 4,
      `Expected >= 4 translate="no" attributes, found ${String(matches.length)}`,
    );
  });
});
