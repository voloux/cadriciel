import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NativeTextWrapper } from "../../../../dist/core/native-style/index.js";

import type { ReactNode } from "react";

function wrapped(children: ReactNode): string {
  return renderToStaticMarkup(
    createElement(
      Fragment,
      null,
      NativeTextWrapper.wrap(children, (text, key) => createElement("b", { key }, text)),
    ),
  );
}

await describe("NativeTextWrapper", async () => {
  await it("wraps loose text and numbers", () => {
    assert.equal(wrapped("Save"), "<b>Save</b>");
    assert.equal(wrapped(0), "<b>0</b>");
    assert.equal(wrapped(null), "");
  });

  await it("joins neighboring text and leaves elements alone", () => {
    const icon = createElement("i", { key: "icon" });
    assert.equal(wrapped([icon, "Items: ", 3, icon]), "<i></i><b>Items: 3</b><i></i>");
    assert.equal(wrapped(icon), "<i></i>");
  });

  await it("reaches text in fragments", () => {
    const fragment = createElement(Fragment, { key: "f" }, "Deep", createElement("i"));
    assert.equal(wrapped(fragment), "<b>Deep</b><i></i>");
  });

  await it("leaves out the blanks between elements", () => {
    assert.equal(
      wrapped([createElement("i", { key: "a" }), " ", createElement("i", { key: "b" })]),
      "<i></i><i></i>",
    );
  });
});
