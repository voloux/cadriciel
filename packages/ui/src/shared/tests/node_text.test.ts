import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, Fragment } from "react";

import { hasElements, readNodeText } from "../../../dist/shared/index.js";

function drawsItsText(): string {
  return "drawn";
}

await describe("text of React nodes", async () => {
  await it("tells plain text from elements", () => {
    assert.equal(hasElements("I agree"), false);
    assert.equal(hasElements(["I agree to ", 2, " terms", null, false]), false);
    assert.equal(hasElements(undefined), false);
    assert.equal(hasElements(createElement("b", null, "I agree")), true);
    assert.equal(hasElements(["I agree to the ", createElement("a", { key: "a" }, "terms")]), true);
  });

  await it("reads the text that an app has passed", () => {
    const link = createElement("a", { href: "#terms" }, "terms");
    assert.equal(readNodeText("  Two\n  words "), "Two words");
    assert.equal(
      readNodeText(createElement("span", null, "I agree to the ", link, ".")),
      "I agree to the terms.",
    );
    assert.equal(readNodeText(createElement(Fragment, null, "Version ", 2)), "Version 2");
    assert.equal(
      readNodeText([
        createElement("h2", { key: "title" }, "Report"),
        createElement("p", { key: "text" }, "Third quarter"),
      ]),
      "Report Third quarter",
      "words of two elements stay apart",
    );
  });

  await it("reads nothing where there is no text to be found", () => {
    assert.equal(readNodeText(undefined), undefined);
    assert.equal(readNodeText([null, true, " "]), undefined);
    assert.equal(readNodeText(createElement(drawsItsText)), undefined);
  });
});
