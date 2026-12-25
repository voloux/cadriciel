import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { ControlAttributesController } from "../../../dist/shared/index.js";

/** Hands a box with the given content to `check`. */
function withBox(html: string, check: (box: HTMLElement) => void): void {
  const env = DomTestController.createDomEnv();
  try {
    const box = env.document.createElement("div");
    box.innerHTML = html;
    env.document.body.append(box);
    check(box);
  } finally {
    env.dispose();
  }
}

function findName(box: HTMLElement): string | undefined {
  return ControlAttributesController.findControl(box)?.id;
}

await describe("ControlAttributesController", async () => {
  await it("finds the first control in what a component has drawn", () => {
    const controls = [
      '<button id="found">Open</button>',
      '<a href="/docs" id="found">Docs</a>',
      '<input id="found">',
      '<span id="found" role="button">Open</span>',
      '<div contenteditable="true" id="found"></div>',
      '<div id="found" tabindex="0"></div>',
    ];
    for (const control of controls) {
      withBox(`<span>Text</span><p>${control}</p><button id="second"></button>`, (box) => {
        assert.equal(findName(box), "found", control);
      });
    }
    withBox('<span>Text</span><div tabindex="-1"></div>', (box) => {
      assert.equal(ControlAttributesController.findControl(box), null);
    });
    // A view of React Native cannot be searched.
    assert.equal(ControlAttributesController.findControl({ measure: () => null }), null);
  });

  await it("tells a control that cannot be used", () => {
    const cases: ReadonlyArray<readonly [string, boolean]> = [
      ["<button disabled></button>", true],
      ['<span aria-disabled="true" role="button"></span>', true],
      ['<button aria-disabled="false"></button>', false],
      ["<span>Text</span>", false],
    ];
    for (const [html, isDisabled] of cases) {
      withBox(html, (box) => {
        assert.equal(ControlAttributesController.hasDisabledControl(box), isDisabled, html);
      });
    }
  });

  await it("completes the attributes of a control, but leaves those it has of its own", () => {
    withBox('<button aria-haspopup="listbox"></button>', (box) => {
      const controller = new ControlAttributesController();
      const read = (): ReadonlyArray<string | null> => {
        const button = box.querySelector("button");
        return ["aria-haspopup", "aria-expanded", "aria-controls"].map(
          (name) => button?.getAttribute(name) ?? null,
        );
      };

      controller.complete(box, { "aria-haspopup": "menu", "aria-expanded": "false" });
      assert.deepEqual(read(), ["listbox", "false", null]);
      controller.complete(box, {
        "aria-haspopup": "menu",
        "aria-expanded": "true",
        "aria-controls": "panel",
      });
      assert.deepEqual(read(), ["listbox", "true", "panel"]);
      controller.complete(box, { "aria-expanded": "false", "aria-controls": undefined });
      assert.deepEqual(read(), ["listbox", "false", null]);

      // A button that the component draws anew knows nothing yet.
      box.replaceChildren(box.ownerDocument.createElement("button"));
      controller.complete(box, { "aria-expanded": "false" });
      assert.deepEqual(read(), [null, "false", null]);
    });
  });

  await it("adds a description next to others and takes only its own away", () => {
    withBox('<button aria-describedby="hint"></button><span></span>', (box) => {
      const controller = new ControlAttributesController();
      const button = box.querySelector("button");
      assert.ok(button !== null);

      controller.describe(box, "tip");
      controller.describe(box, "tip");
      assert.equal(button.getAttribute("aria-describedby"), "hint tip");
      controller.describe(box, undefined);
      assert.equal(button.getAttribute("aria-describedby"), "hint");

      button.removeAttribute("aria-describedby");
      controller.describe(box, "tip");
      controller.describe(box, "other");
      assert.equal(button.getAttribute("aria-describedby"), "other");
      controller.describe(box, undefined);
      assert.equal(button.hasAttribute("aria-describedby"), false);
    });
  });
});
