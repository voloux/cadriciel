import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Avatar,
  AvatarController,
  AvatarModel,
  AvatarStyleResolver,
} from "../../../../dist/components/avatar/index.js";

await describe("Avatar", async () => {
  await it("renders deterministic fallback initials, presence indicator, story ring, and squircle shape", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Avatar, {
          name: "Ada Lovelace",
          size: "lg",
          shape: "squircle",
          presence: "online",
          storyRing: true,
          testId: "user-avatar",
        }),
      ),
    );

    try {
      const root = view.getByTestId("user-avatar");
      assert.equal(root.getAttribute("role"), "img");
      assert.equal(root.getAttribute("aria-label"), "Ada Lovelace, online");
      assert.equal(view.getByTestId("user-avatar-initials").textContent, "AL");
      const presence = view.getByTestId("user-avatar-presence");
      assert.equal(presence.getAttribute("aria-label"), "Status: online");
    } finally {
      view.unmount();
    }
  });

  await it("renders image and falls back to initials on error", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Avatar, {
          src: "https://example.com/ada.png",
          name: "Grace Hopper",
          size: "md",
          testId: "img-avatar",
        }),
      ),
    );

    try {
      const img = view.getByTestId("img-avatar-image");
      assert.equal(img.getAttribute("src"), "https://example.com/ada.png");
      act(() => {
        img.dispatchEvent(new Event("error"));
      });
      assert.equal(view.getByTestId("img-avatar-initials").textContent, "GH");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with initials", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Avatar, { name: "Alan Turing", size: "xl", presence: "busy" }),
      ),
    );
    assert.ok(html.includes("AT"));
    assert.ok(html.includes("Status: busy"));
  });

  await it("honors config.defaults.avatar.shape while explicit shape prop takes precedence", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { avatar: { shape: "square" } } } },
        createElement(Avatar, { name: "Ada Lovelace", testId: "square-avatar" }),
        createElement(Avatar, { name: "Ada Lovelace", shape: "circle", testId: "circle-avatar" }),
      ),
    );

    try {
      const squareDisc = view.getByTestId("square-avatar-disc");
      assert.ok(squareDisc.style.borderRadius === "0px" || squareDisc.style.borderRadius === "0");

      const circleDisc = view.getByTestId("circle-avatar-disc");
      assert.equal(circleDisc.style.borderRadius, "9999px");
    } finally {
      view.unmount();
    }
  });

  await it("keeps rounded shapes within the brand radius scale and astral initials intact", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", geometryScale: { borderRadiusCap: 3 } } },
        createElement(Avatar, { name: "Ada Lovelace", shape: "rounded", testId: "rounded-avatar" }),
        createElement(Avatar, {
          name: "Ada Lovelace",
          shape: "squircle",
          testId: "squircle-avatar",
        }),
        createElement(Avatar, { name: "\u{1F600}\u{1F680}\u{1F389}", testId: "emoji-avatar" }),
        createElement(Avatar, { name: "👩‍💻 Ada", testId: "zwj-emoji-avatar" }),
        createElement(Avatar, { name: "   ", testId: "blank-avatar" }),
      ),
    );

    try {
      assert.equal(view.getByTestId("rounded-avatar-disc").style.borderRadius, "3px");
      assert.equal(view.getByTestId("squircle-avatar-disc").style.borderRadius, "3px");
      assert.equal(view.getByTestId("emoji-avatar-initials").textContent, "\u{1F600}\u{1F680}");
      assert.ok(view.getByTestId("zwj-emoji-avatar-initials").textContent.includes("👩‍💻"));
      assert.equal(view.getByTestId("blank-avatar").getAttribute("aria-label"), "User avatar");
    } finally {
      view.unmount();
    }
  });

  await it("manages image load/error fallback and hover state via AvatarModel and AvatarController", () => {
    const model = new AvatarModel({
      src: "https://example.com/a.png",
      name: "Ada Lovelace",
      size: "md",
      shape: "circle",
      presence: "online",
      pulse: false,
      storyRing: false,
      decorative: false,
      reducedMotion: false,
    });
    const controller = new AvatarController(model);
    assert.equal(controller.getState().initials, "AL");
    assert.equal(controller.getState().showImage, true);
    controller.handleImageLoad();
    assert.equal(controller.getState().isImageLoaded, true);
    controller.handleImageError();
    assert.equal(controller.getState().showImage, false);
    controller.setHovered(true);
    assert.equal(controller.getState().hovered, true);
    assert.equal(typeof AvatarStyleResolver.resolve, "function");
  });
});
