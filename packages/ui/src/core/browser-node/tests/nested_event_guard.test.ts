import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { NestedEventGuard } from "../../../../dist/core/index.js";

type Source = "itself" | "control" | "panel";

/** Where an event comes from, in the eyes of the element that hears it. */
function sourceOf(target: unknown, currentTarget: unknown): Source {
  const event = { target, currentTarget };
  if (NestedEventGuard.isFromPanel(event)) {
    assert.ok(NestedEventGuard.isFromControl(event), "a panel is a control as well");
    return "panel";
  }
  return NestedEventGuard.isFromControl(event) ? "control" : "itself";
}

/** Puts `html` on a page and hands a function to `check` that finds elements by their id. */
function withPage(html: string, check: (find: (id: string) => Element) => void): void {
  const env = DomTestController.createDomEnv();
  try {
    env.document.body.innerHTML = html;
    check((id) => {
      const found = env.document.querySelector(`#${id}`);
      assert.ok(found !== null);
      return found;
    });
  } finally {
    env.dispose();
  }
}

await describe("core/browser-node NestedEventGuard", async () => {
  await it("tells the controls inside of an element from its own content", () => {
    const html = `
      <div id="box" role="checkbox" tabindex="0">
        <span id="text">I agree to the <a href="#terms" id="link"><b id="word">terms</b></a></span>
        <button disabled id="off">Off</button>
        <label id="label">Name</label>
        <i id="mark" tabindex="-1">*</i>
        <input id="field"><input id="hidden" type="hidden">
      </div>`;
    withPage(html, (find) => {
      const box = find("box");
      for (const id of ["box", "text", "mark", "hidden"]) {
        assert.equal(sourceOf(find(id), box), "itself", id);
      }
      for (const id of ["link", "word", "off", "label", "field"]) {
        assert.equal(sourceOf(find(id), box), "control", id);
      }
      assert.equal(sourceOf(find("word"), find("link")), "itself", "the link hears itself");
    });
  });

  await it("counts the marked areas that belong to a control beside them", () => {
    const [[name, value] = ["", ""]] = Object.entries(NestedEventGuard.PRESS_AREA);
    const html = `
      <div id="row">
        <div id="track" ${name}="${value}"><i id="fill"></i><b id="thumb" role="slider"></b></div>
        <p id="text">Volume</p>
      </div>`;
    withPage(html, (find) => {
      const row = find("row");
      assert.equal(sourceOf(find("track"), row), "control");
      assert.equal(sourceOf(find("fill"), row), "control");
      assert.equal(sourceOf(find("text"), row), "itself");
      assert.equal(sourceOf(find("fill"), find("track")), "itself", "the track hears itself");

      const takesFocus = (id: string): boolean =>
        NestedEventGuard.isFromFocusableControl({ target: find(id), currentTarget: row });
      assert.deepEqual(["fill", "text", "thumb"].map(takesFocus), [false, false, true]);
    });
  });

  await it("recognizes panels next to their control and at the end of the page", () => {
    const html = `
      <div id="row">
        <button id="trigger">Open</button>
        <span data-vx-anchor-layer="true"><div id="calendar"><i id="day">1</i></div></span>
      </div>
      <div id="menu"><i id="item">Edit</i></div>`;
    withPage(html, (find) => {
      assert.equal(sourceOf(find("day"), find("row")), "panel");
      assert.equal(sourceOf(find("day"), find("calendar")), "itself", "inside of the panel");
      // React passes these on to the elements around the control.
      assert.equal(sourceOf(find("item"), find("row")), "panel");
      assert.equal(sourceOf(find("trigger"), find("row")), "control");
    });
  });

  await it("answers `false` for the events of React Native", () => {
    for (const [target, currentTarget] of [
      [undefined, {}],
      [{ measure: null }, { measure: null }],
      [42, undefined],
    ]) {
      assert.equal(sourceOf(target, currentTarget), "itself");
    }
  });
});
