import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxI18nProvider, enMessages, useVolouxMessages } from "@voloux/ui/i18n";

function useDefaultProbe() {
  const ctx = useVolouxMessages();
  return createElement(
    "span",
    { "data-testid": "i18n-default" },
    `${ctx.locale}:${ctx.messages.close}:${ctx.messages.search}`,
  );
}

await describe("useVolouxMessages", async () => {
  await it("returns default en-US messages outside a provider and reads provided values inside one", () => {
    const fallbackTree = DomTestController.renderWeb(createElement(useDefaultProbe));
    try {
      assert.equal(
        fallbackTree.getByTestId("i18n-default").textContent,
        `en-US:${enMessages.close}:${enMessages.search}`,
      );
    } finally {
      fallbackTree.unmount();
    }

    const customTree = DomTestController.renderWeb(
      createElement(
        VolouxI18nProvider,
        { locale: "de-DE", messages: { close: "Schließen", search: "Suchen" } },
        createElement(useDefaultProbe),
      ),
    );
    try {
      assert.equal(customTree.getByTestId("i18n-default").textContent, "de-DE:Schließen:Suchen");
    } finally {
      customTree.unmount();
    }
  });
});
