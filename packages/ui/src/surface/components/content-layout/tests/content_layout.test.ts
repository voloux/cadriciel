import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ContentLayout } from "../../../../../dist/surface/index.web.js";

await describe("ContentLayout", async () => {
  await it("adds nothing on the web, where the container's style does the work", () => {
    const style = { display: "grid", gridTemplateColumns: "1fr 1fr", overflow: "auto" };
    assert.equal(
      renderToStaticMarkup(
        createElement(ContentLayout, { style }, "Text", createElement("i"), "More"),
      ),
      "Text<i></i>More",
    );
    assert.equal(renderToStaticMarkup(createElement(ContentLayout, { isScrollView: true })), "");
  });
});
