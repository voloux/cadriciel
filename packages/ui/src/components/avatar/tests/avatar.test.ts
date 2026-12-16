import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Avatar } from "../../../../dist/components/avatar/index.js";

await describe("Avatar", async () => {
  await it("renders deterministic fallback initials, presence indicator, story ring, and squircle shape", () => {
    const view = renderWeb(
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
      // The presence dot is a presentational child of role="img", so the status is in the name.
      assert.equal(root.getAttribute("aria-label"), "Ada Lovelace, online");
      assert.equal(view.getByTestId("user-avatar-initials").textContent, "AL");
      const presence = view.getByTestId("user-avatar-presence");
      assert.equal(presence.getAttribute("aria-label"), "Status: online");
    } finally {
      view.unmount();
    }
  });

  await it("renders image and falls back to initials on error", () => {
    const view = renderWeb(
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
    const html = renderSsr(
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
    const view = renderWeb(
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
    const view = renderWeb(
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
        createElement(Avatar, { name: "   ", testId: "blank-avatar" }),
      ),
    );

    try {
      assert.equal(view.getByTestId("rounded-avatar-disc").style.borderRadius, "3px");
      assert.equal(view.getByTestId("squircle-avatar-disc").style.borderRadius, "3px");
      assert.equal(view.getByTestId("emoji-avatar-initials").textContent, "\u{1F600}\u{1F680}");
      assert.equal(view.getByTestId("blank-avatar").getAttribute("aria-label"), "User avatar");
    } finally {
      view.unmount();
    }
  });
});
