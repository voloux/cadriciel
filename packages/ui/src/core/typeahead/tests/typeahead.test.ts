import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { TypeaheadController } from "../../../../dist/core/typeahead/index.js";

await describe("@voloux/ui/core/typeahead", async () => {
  await it("matches accumulated prefix buffers and resets after the 500ms timeout", () => {
    const typeahead = new TypeaheadController({
      items: ["Apple", "Apricot", "Banana", "Blueberry"],
    });
    assert.equal(typeahead.pushChar("a", 100), 0);
    assert.equal(typeahead.pushChar("p", 200), 0);
    assert.equal(typeahead.pushChar("r", 300), 1);
    assert.equal(typeahead.pushChar("b", 900), 2);
  });

  await it("cycles on repeated identical characters while favoring literal multi-character prefixes", () => {
    const cycle = new TypeaheadController({ items: ["Save", "Send", "Share", "Open"] });
    assert.equal(cycle.pushChar("s", 0), 0);
    assert.equal(cycle.pushChar("s", 100), 1);
    assert.equal(cycle.pushChar("s", 200), 2);
    assert.equal(cycle.pushChar("s", 300), 0);

    const literal = new TypeaheadController({ items: ["Apple", "Aardvark"] });
    assert.equal(literal.pushChar("a", 0), 0);
    assert.equal(literal.pushChar("a", 100), 1);
  });

  await it("tells whether the next character goes on with the typed text", () => {
    const typeahead = new TypeaheadController({ items: ["New York", "Newark"] });
    assert.equal(typeahead.isTyping(0), false);
    typeahead.pushChar("n", 0);
    assert.equal(typeahead.isTyping(500), true);
    assert.equal(typeahead.isTyping(600), false);
    typeahead.reset();
    assert.equal(typeahead.isTyping(0), false);
  });
});
