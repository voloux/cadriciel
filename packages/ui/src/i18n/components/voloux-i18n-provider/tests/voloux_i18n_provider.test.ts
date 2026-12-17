import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxI18nProvider, useVolouxMessages } from "@voloux/ui/i18n";

function useMessageProbe(props: { readonly testId: string }) {
  const { locale, messages } = useVolouxMessages();
  return createElement(
    "span",
    { "data-testid": props.testId },
    `${locale}|${messages.close}|${messages.cancel}`,
  );
}

await describe("VolouxI18nProvider", async () => {
  await it("merges partial message overrides with parent messages and supports nested locale overrides", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxI18nProvider,
        { locale: "fr-FR", messages: { close: "Fermer" } },
        createElement(useMessageProbe, { testId: "outer" }),
        createElement(
          VolouxI18nProvider,
          { messages: { cancel: "Annuler" } },
          createElement(useMessageProbe, { testId: "inner" }),
        ),
        createElement(
          VolouxI18nProvider,
          { locale: "fr-CA" },
          createElement(useMessageProbe, { testId: "locale-only" }),
        ),
      ),
    );

    try {
      assert.equal(tree.getByTestId("outer").textContent, "fr-FR|Fermer|Cancel");
      assert.equal(tree.getByTestId("inner").textContent, "fr-FR|Fermer|Annuler");
      assert.equal(tree.getByTestId("locale-only").textContent, "fr-CA|Fermer|Cancel");
    } finally {
      tree.unmount();
    }
  });
});
