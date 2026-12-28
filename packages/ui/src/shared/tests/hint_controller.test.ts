import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import { HintController } from "../../../dist/shared/index.js";

type Check = (find: (id: string) => Element, document: Document) => void;

/** Puts `html` on a page and hands a function to `check` that finds elements by their id. */
function withPage(html: string, check: Check): void {
  const env = DomTestController.createDomEnv();
  try {
    env.document.body.innerHTML = html;
    check((id) => {
      const found = env.document.querySelector(`#${id}`);
      assert.ok(found !== null);
      return found;
    }, env.document);
  } finally {
    env.dispose();
  }
}

/** Presses Escape and returns whether the page around the hints has heard of it. */
function pressEscape(target: Element): boolean {
  let isHeard = false;
  const listen = (): void => {
    isHeard = true;
  };
  target.addEventListener("keydown", listen);
  target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  target.removeEventListener("keydown", listen);
  return isHeard;
}

await describe("HintController", async () => {
  await it("shows no hint over a panel that is open", () => {
    const html = `
      <div id="menu"><button aria-expanded="true" aria-haspopup="menu" id="more">More</button></div>
      <div id="list"><input aria-expanded="true" id="name" role="combobox"></div>
      <div id="section"><button aria-expanded="true" id="details">Details</button></div>
      <div id="panel"><i id="item">Edit</i></div>`;
    withPage(html, (find) => {
      const mayShow = (target: string, currentTarget: string): boolean =>
        HintController.mayShowOnHover({ target: find(target), currentTarget: find(currentTarget) });
      assert.equal(mayShow("more", "menu"), false);
      assert.equal(mayShow("name", "list"), false);
      assert.equal(mayShow("details", "section"), true, "a section below covers nothing");
      assert.equal(mayShow("item", "section"), false, "the pointer is in the panel");
    });
  });

  await it("shows a hint for the focus of the keyboard, not for the one that a press leaves", () => {
    withPage(`<div id="box"><button id="save">Save</button><input id="name"></div>`, (find) => {
      const mayShow = (target: string): boolean =>
        HintController.mayShowOnFocus({ target: find(target), currentTarget: find("box") });
      InputModalityController.setModality("keyboard");
      assert.deepEqual([mayShow("save"), mayShow("name")], [true, true]);
      InputModalityController.setModality("pointer");
      assert.deepEqual([mayShow("save"), mayShow("name")], [false, true]);
      InputModalityController.resetForTests();
    });
  });

  await it("tells when a control is used, so that its hint can go", () => {
    const html = `
      <div id="box">
        <button id="save">Save</button><button aria-haspopup="menu" id="more">More</button>
        <input id="name"><input id="city" role="combobox">
      </div>`;
    withPage(html, (find) => {
      const isUsed = (target: string, event: object): boolean =>
        HintController.isUsed({ ...event, target: find(target), currentTarget: find("box") });
      const press = { pointerType: "mouse", button: 0 };
      assert.equal(isUsed("save", press), true);
      assert.equal(isUsed("save", { ...press, pointerType: "touch" }), false, "a finger rests");
      assert.equal(isUsed("save", { ...press, button: 2 }), false);
      assert.equal(isUsed("name", press), false, "people read the hint while they write");
      assert.equal(isUsed("city", press), true, "its list opens");

      const keysOf = (target: string): readonly string[] =>
        ["Enter", " ", "ArrowDown", "a", "Tab", "Escape"].filter((key) => isUsed(target, { key }));
      assert.deepEqual(keysOf("save"), ["Enter", " "]);
      assert.deepEqual(keysOf("more"), ["Enter", " ", "ArrowDown"]);
      assert.equal(keysOf("name").length, 0);
      assert.deepEqual(keysOf("city"), ["Enter", " ", "ArrowDown", "a"]);
    });
  });

  await it("closes one hint with each Escape, the newest first, before anything around them", () => {
    withPage(
      `<button id="save">Save</button><div id="card"><a id="more">More</a></div>`,
      (find) => {
        const closed: string[] = [];
        const watch = (name: string, panel: Element | null): (() => void) =>
          HintController.watchEscape(
            () => panel,
            () => {
              closed.push(name);
            },
          );
        const stops = [watch("card", find("card")), watch("tooltip", null)];

        assert.equal(pressEscape(find("save")), false);
        assert.deepEqual(closed, ["tooltip"]);
        // The card takes care of the keys inside of it by itself.
        assert.equal(pressEscape(find("more")), true);
        assert.equal(pressEscape(find("save")), false);
        assert.deepEqual(closed, ["tooltip", "card"]);
        // Both may still be on the page, but have had their turn.
        assert.equal(pressEscape(find("save")), true);

        for (const stop of stops) {
          stop();
        }
        const stop = watch("again", null);
        stop();
        assert.equal(pressEscape(find("save")), true, "a hint that is gone hears nothing");
      },
    );
  });
});
