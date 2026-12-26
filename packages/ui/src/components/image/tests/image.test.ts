import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Image,
  ImageController,
  ImageModel,
  ImageStyleResolver,
} from "../../../../dist/components/image/index.js";

await describe("Image", async () => {
  await it("wraps MediaPrimitive, handles error fallback, and supports onPress", () => {
    let presses = 0;

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Image, {
          src: "https://example.com/photo.jpg",
          alt: "Mountain vista",
          aspectRatio: "16 / 9",
          fit: "cover",
          placeholderColor: "#1f2937",
          radius: 12,
          fallback: createElement("span", null, "Custom fallback"),
          onPress: () => {
            presses += 1;
          },
          testId: "hero-img",
        }),
      ),
    );

    try {
      const root = view.getByTestId("hero-img");
      const media = view.getByTestId("hero-img-media");
      assert.equal(media.getAttribute("alt"), "Mountain vista");
      assert.equal(media.getAttribute("src"), "https://example.com/photo.jpg");

      act(() => {
        root.click();
      });
      assert.equal(presses, 1);

      act(() => {
        media.dispatchEvent(new Event("error"));
      });
      assert.ok(view.getByTestId("hero-img-fallback").textContent.includes("Custom fallback"));
    } finally {
      view.unmount();
    }
  });

  await it("draws the configured focus ring on keyboard focus only and hides the default fallback of a decorative image", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              focusRing: { width: 4, offset: 0, style: "solid", visibility: "keyboard-only" },
            },
          },
        },
        createElement(Image, {
          src: "https://example.com/a.jpg",
          alt: "Pressable",
          onPress: () => undefined,
          testId: "ring-img",
        }),
        createElement(Image, { src: "", alt: "", decorative: true, testId: "deco-img" }),
      ),
    );

    try {
      const root = view.getByTestId("ring-img");
      act(() => {
        document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
        root.focus();
      });
      assert.equal(root.style.boxShadow, "");

      act(() => {
        root.blur();
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
        root.focus();
      });
      assert.ok(root.style.boxShadow.startsWith("0 0 0 4px"));
      assert.ok(!root.style.outline.includes("solid"));

      assert.equal(
        view.getByTestId("deco-img-fallback-default").getAttribute("aria-hidden"),
        "true",
      );
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with alt attribute", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Image, {
          src: "https://example.com/cover.jpg",
          alt: "Editorial cover",
          fit: "contain",
        }),
      ),
    );
    assert.ok(html.includes('alt="Editorial cover"'));
  });

  await it("tracks load, error, and interaction states via ImageModel and ImageController", () => {
    const model = new ImageModel({
      src: "https://example.com/photo.jpg",
      reducedMotion: false,
      interactive: true,
    });
    const controller = new ImageController(model);
    assert.equal(controller.getState().isLoaded, false);
    assert.equal(controller.getState().showShimmer, true);
    let loadedCalled = false;
    controller.handleLoad(() => {
      loadedCalled = true;
    });
    assert.equal(loadedCalled, true);
    assert.equal(controller.getState().isLoaded, true);
    assert.equal(controller.getState().showShimmer, false);
    controller.handleError();
    assert.equal(controller.getState().hasError, true);
    assert.equal(typeof ImageStyleResolver.resolve, "function");
  });

  await it("ends the picture exactly at the edge of a frame with a ratio", () => {
    const picture = { src: "/a.jpg", alt: "A lake" };
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Image, { ...picture, aspectRatio: 1.5, testId: "ratio" }),
        createElement(Image, { ...picture, aspectRatio: 1.5, onPress: () => {}, testId: "button" }),
        createElement(Image, { ...picture, style: { aspectRatio: "1.5" }, testId: "styled" }),
        createElement(Image, { ...picture, testId: "plain" }),
        createElement(Image, {
          ...picture,
          aspectRatio: 1.5,
          style: { display: "inline-block" },
          testId: "own",
        }),
      ),
    );
    try {
      // For a height of 100%, Safari rounds the ratio and forgets the padding of the frame.
      for (const testId of ["ratio", "button", "styled"]) {
        const frame = view.getByTestId(testId);
        const box = view.getByTestId(`${testId}-media`).parentElement;
        assert.equal(box?.parentElement, frame, testId);
        assert.equal(box.style.flexGrow, "1", testId);
        assert.equal(frame.style.flexDirection, "column", testId);
      }
      for (const testId of ["plain", "own"]) {
        const frame = view.getByTestId(testId);
        assert.equal(view.getByTestId(`${testId}-media`).parentElement, frame, testId);
      }
      assert.equal(view.getByTestId("own").style.display, "inline-block");
    } finally {
      view.unmount();
    }
  });

  await it("takes the same size with and without a press, and stays inside its container", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Image, { src: "/a.jpg", alt: "A lake", width: 200, testId: "plain" }),
        createElement(Image, {
          src: "/a.jpg",
          alt: "A lake",
          width: "50%",
          height: "100%",
          onPress: () => {},
          testId: "pressable",
        }),
      ),
    );
    try {
      const plain = view.getByTestId("plain");
      assert.equal(plain.style.width, "200px");
      assert.equal(plain.style.maxWidth, "100%");
      // Long text next to it wraps instead of squeezing it.
      assert.equal(plain.style.flexShrink, "0");

      // Shares of the container count once, for the outermost box.
      const button = view.getByTestId("pressable");
      const outer = button.parentElement;
      assert.ok(outer !== null);
      assert.deepEqual([outer.style.width, outer.style.height], ["50%", "100%"]);
      assert.deepEqual([button.style.width, button.style.height], ["100%", "100%"]);
    } finally {
      view.unmount();
    }
  });
});
