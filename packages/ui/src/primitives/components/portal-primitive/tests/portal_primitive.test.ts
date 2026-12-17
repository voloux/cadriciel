import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { PortalPrimitive } from "../../../../../dist/primitives/components/portal-primitive/index.web.js";

function wrapperOf(testId: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${testId}"]`)?.closest("[data-vx-portal]") ?? null;
}

await describe("PortalPrimitive", async () => {
  await it("renders into document.body, supports disabled inline and visible=false", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        { testId: "host" },
        createElement(
          PortalPrimitive,
          null,
          createElement(Box, { testId: "portaled" }, "In Portal"),
        ),
        createElement(
          PortalPrimitive,
          { disabled: true },
          createElement(Box, { testId: "inline-portal" }, "Inline"),
        ),
        createElement(
          PortalPrimitive,
          { visible: false },
          createElement(Box, { testId: "hidden-portal" }, "Hidden"),
        ),
      ),
    );

    try {
      const host = tree.getByTestId("host");
      const portaled = document.querySelector('[data-testid="portaled"]');
      assert.ok(portaled !== null);
      assert.equal(host.contains(portaled), false);
      assert.equal(document.body.contains(portaled), true);

      const inlinePortal = tree.getByTestId("inline-portal");
      assert.equal(host.contains(inlinePortal), true);

      const hidden = document.querySelector('[data-testid="hidden-portal"]');
      assert.equal(hidden, null);
    } finally {
      tree.unmount();
    }
  });

  await it("scopes with VolouxProvider tokens, attributes, dir, and containerId via getElementById", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "liquid-glass", layout: { direction: "rtl", scrollbar: "hidden" } },
          scheme: "dark",
        },
        createElement(Box, { id: "vx-custom-portal-root" }),
        createElement(
          PortalPrimitive,
          null,
          createElement(Box, { testId: "scoped-portal-child" }, "Scoped"),
        ),
      ),
    );

    try {
      const child = document.querySelector('[data-testid="scoped-portal-child"]');
      assert.ok(child !== null);
      assert.equal(document.body.contains(child), true);
      const wrapper = child.parentElement;
      assert.ok(wrapper !== null);
      assert.equal(wrapper.getAttribute("data-vx-portal"), "true");
      assert.equal(wrapper.getAttribute("data-vx-preset"), "liquid-glass");
      assert.equal(wrapper.getAttribute("data-vx-scheme"), "dark");
      assert.equal(wrapper.getAttribute("data-vx-scrollbar"), "hidden");
      assert.equal(wrapper.getAttribute("dir"), "rtl");
      assert.ok(wrapper.style.getPropertyValue("--vx-canvas").length > 0);
      assert.equal(wrapper.style.transform, "");
      assert.equal(wrapper.style.filter, "");

      tree.rerender(
        createElement(
          VolouxProvider,
          {
            config: { preset: "liquid-glass", layout: { direction: "rtl", scrollbar: "hidden" } },
            scheme: "dark",
          },
          createElement(Box, { id: "vx-custom-portal-root" }),
          createElement(
            PortalPrimitive,
            { containerId: "vx-custom-portal-root" },
            createElement(Box, { testId: "scoped-portal-child" }, "Scoped"),
          ),
        ),
      );

      const customTarget = document.getElementById("vx-custom-portal-root");
      const movedChild = document.querySelector('[data-testid="scoped-portal-child"]');
      assert.ok(customTarget !== null);
      assert.ok(movedChild !== null);
      assert.equal(customTarget.contains(movedChild), true);
    } finally {
      tree.unmount();
    }
  });

  await it("lifts nested portals above their enclosing overlay layer", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        PortalPrimitive,
        { layer: 400 },
        createElement(
          Box,
          { testId: "dialog", style: { position: "fixed", zIndex: 400 } },
          createElement(
            PortalPrimitive,
            { layer: 200 },
            createElement(
              Box,
              { testId: "menu", style: { position: "fixed", zIndex: 200 } },
              createElement(
                PortalPrimitive,
                null,
                createElement(Box, { testId: "submenu" }, "Submenu"),
              ),
            ),
          ),
        ),
      ),
    );

    try {
      assert.equal(wrapperOf("dialog")?.style.zIndex, "");
      assert.equal(wrapperOf("menu")?.style.zIndex, "400");
      assert.equal(wrapperOf("menu")?.style.position, "relative");
      assert.equal(wrapperOf("submenu")?.style.zIndex, "400");
      assert.notEqual(wrapperOf("menu"), wrapperOf("dialog"));
    } finally {
      tree.unmount();
    }
  });
});
