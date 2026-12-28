import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { BodyScrollLockController } from "../../../dist/shared/index.js";

/** The window of an iPhone, of which the keyboard leaves 410 pixels visible. */
class Phone {
  readonly env = DomTestController.createDomEnv();
  readonly viewport = Object.assign(new this.env.window.EventTarget(), {
    height: 678,
    offsetTop: 0,
    scale: 1,
  });
  top = 40;
  width = 402;

  constructor() {
    this.env.document.body.innerHTML = `<button id="opener"></button><input id="page">
      <div id="dialog"><input id="name"><input id="city"><button id="save"></button></div>`;
    Object.defineProperties(this.env.window, {
      innerHeight: { value: 678 },
      innerWidth: { get: () => this.width },
      scrollX: { value: 0 },
      scrollY: { get: () => this.top },
      scrollTo: {
        value: ({ top }: { readonly top: number }) => {
          this.top = top;
        },
      },
      visualViewport: { value: this.viewport },
    });
  }

  focus(id: string): void {
    this.env.document.getElementById(id)?.focus();
  }

  /** What Safari does about 100 ms after a field has got the focus. */
  openKeyboard(top: number): void {
    this.viewport.height = 410;
    this.viewport.dispatchEvent(new Event("resize"));
    this.moveTo(top);
  }

  moveTo(top: number): void {
    this.top = top;
    this.env.document.dispatchEvent(new Event("scroll"));
    this.viewport.dispatchEvent(new Event("scroll"));
  }

  closeKeyboard(): void {
    this.viewport.dispatchEvent(new Event("scroll"));
    this.viewport.height = 678;
    this.viewport.dispatchEvent(new Event("resize"));
  }

  turn(): void {
    this.width = 874;
  }

  blur(): void {
    const { activeElement } = this.env.document;
    if (activeElement instanceof HTMLElement) {
      activeElement.blur();
    }
  }
}

function withPhone(inspect: (phone: Phone, release: () => void) => void): void {
  const phone = new Phone();
  const release = BodyScrollLockController.acquire();
  try {
    inspect(phone, release);
  } finally {
    release();
    phone.env.dispose();
  }
}

await describe("the page behind a dialog on a phone", async () => {
  await it("goes back to its place when the keyboard has closed", () => {
    withPhone((phone) => {
      phone.focus("city");
      phone.openKeyboard(388);
      assert.equal(phone.top, 388);

      phone.blur();
      phone.viewport.dispatchEvent(new Event("scroll"));
      // Moving it while the keyboard slides away would move the dialog as well.
      assert.equal(phone.top, 388);
      phone.closeKeyboard();
      assert.equal(phone.top, 40);
    });
  });

  await it("keeps its place while the visitor goes from one field to the next", () => {
    withPhone((phone) => {
      phone.focus("city");
      phone.openKeyboard(388);
      phone.focus("name");
      phone.moveTo(326);
      assert.equal(phone.top, 326);
      phone.blur();
      phone.closeKeyboard();
      assert.equal(phone.top, 40);
    });
  });

  await it("is back before the focus returns when the dialog closes with an open keyboard", () => {
    withPhone((phone, release) => {
      phone.focus("city");
      phone.openKeyboard(388);
      phone.focus("save");
      assert.equal(phone.top, 388);
      release();
      assert.equal(phone.top, 388);
      phone.focus("opener");
      assert.equal(phone.top, 40);

      phone.moveTo(200);
      phone.closeKeyboard();
      assert.equal(phone.top, 200);
    });
  });

  await it("goes back when the field is removed together with the dialog", () => {
    withPhone((phone, release) => {
      phone.focus("city");
      phone.openKeyboard(388);
      release();
      phone.env.document.getElementById("dialog")?.remove();
      phone.closeKeyboard();
      assert.equal(phone.top, 40);
    });
  });

  await it("keeps its place when one dialog follows another", () => {
    withPhone((phone, release) => {
      phone.focus("city");
      phone.openKeyboard(388);
      release();
      const releaseNext = BodyScrollLockController.acquire();
      phone.focus("name");
      phone.blur();
      phone.closeKeyboard();
      assert.equal(phone.top, 40);
      releaseNext();
    });
  });

  await it("stays where the app has scrolled to", (context) => {
    context.mock.timers.enable({ apis: ["Date"], now: 0 });
    withPhone((phone, release) => {
      phone.focus("city");
      phone.openKeyboard(388);
      context.mock.timers.tick(1000);
      // The visitor chooses a section in a command palette.
      phone.moveTo(900);
      release();
      phone.focus("opener");
      phone.closeKeyboard();
      assert.equal(phone.top, 900);
    });
    withPhone((phone) => {
      phone.moveTo(500);
      phone.focus("city");
      phone.openKeyboard(848);
      phone.blur();
      phone.closeKeyboard();
      assert.equal(phone.top, 500);
    });
  });

  await it("stays where it is after the phone has been turned", () => {
    withPhone((phone) => {
      phone.focus("city");
      phone.openKeyboard(388);
      phone.turn();
      phone.blur();
      phone.closeKeyboard();
      assert.equal(phone.top, 388);
    });
  });

  await it("leaves the fields of the page to the browser", () => {
    withPhone((phone, release) => {
      release();
      phone.focus("page");
      phone.openKeyboard(388);
      phone.blur();
      phone.closeKeyboard();
      assert.equal(phone.top, 388);
    });
  });
});
