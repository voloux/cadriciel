import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  Alert,
  AudioPlayer,
  Banner,
  Blockquote,
  BottomSheet,
  Button,
  ButtonGroup,
  Card,
  Chip,
  CopyButton,
  Divider,
  Drawer,
  EmptyState,
  HoldToConfirmButton,
  IconButton,
  Image,
  InlineCode,
  StatCard,
  StickyHeader,
  Timeline,
  ToggleButton,
  TopAppBar,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

type Render = (style: PrimitiveStyle) => ReactElement;

function press(): void {}

/** Components of several boxes, of which the innermost is the painted one. */
const NESTED: Readonly<Record<string, Render>> = {
  Button: (style) => createElement(Button, { style }, "Save"),
  IconButton: (style) => createElement(IconButton, { icon: "heart", ariaLabel: "Like", style }),
  ToggleButton: (style) => createElement(ToggleButton, { style }, "Bold"),
  CopyButton: (style) => createElement(CopyButton, { value: "a", label: "Copy", style }),
  HoldToConfirmButton: (style) =>
    createElement(HoldToConfirmButton, { onConfirm: press, style }, "Delete"),
  "pressable Chip": (style) => createElement(Chip, { label: "Filter", onPress: press, style }),
  "removable Chip": (style) => createElement(Chip, { label: "Tag", onRemove: press, style }),
  "attached ButtonGroup": (style) =>
    createElement(
      ButtonGroup,
      { ariaLabel: "Range", attached: true, style },
      createElement(Button, { emphasis: "ghost" }, "Day"),
    ),
  "copyable InlineCode": (style) => createElement(InlineCode, { copyable: true, style }, "npm i"),
};

const OTHERS: Readonly<Record<string, Render>> = {
  "status Chip": (style) => createElement(Chip, { label: "Active", style }),
  ButtonGroup: (style) =>
    createElement(ButtonGroup, { ariaLabel: "Actions", style }, createElement(Button, {}, "Day")),
  InlineCode: (style) => createElement(InlineCode, { style }, "npm i"),
  StatCard: (style) => createElement(StatCard, { label: "Users", value: "981", style }),
  "pressable StatCard": (style) =>
    createElement(StatCard, { label: "Users", value: "981", onPress: press, style }),
  Alert: (style) => createElement(Alert, { title: "Heads up", style }),
  Banner: (style) => createElement(Banner, { title: "Maintenance", style }),
  EmptyState: (style) => createElement(EmptyState, { title: "Nothing here", style }),
  AudioPlayer: (style) =>
    createElement(AudioPlayer, { src: "/track.mp3", title: "Track", durationSec: 60, style }),
  VideoPlayer: (style) => createElement(VideoPlayer, { src: "/film.mp4", style }),
  Card: (style) => createElement(Card, { style }, "Text"),
  "pressable Card": (style) => createElement(Card, { onPress: press, style }, "Text"),
  Image: (style) => createElement(Image, { src: "/a.jpg", alt: "A lake", style }),
  "pressable Image": (style) =>
    createElement(Image, { src: "/a.jpg", alt: "A lake", onPress: press, style }),
};

/** Components with a line along one side only. */
const EDGED: Readonly<Record<string, Render>> = {
  Banner: (style) => createElement(Banner, { title: "Maintenance", style }),
  Blockquote: (style) => createElement(Blockquote, { style }, "Less is more."),
  BottomSheet: (style) =>
    createElement(BottomSheet, { defaultOpen: true, title: "Sheet", style }, "Text"),
  Divider: (style) => createElement(Divider, { style }),
  "vertical Divider": (style) => createElement(Divider, { orientation: "vertical", style }),
  StickyHeader: (style) => createElement(StickyHeader, { style }, "Title"),
  TopAppBar: (style) => createElement(TopAppBar, { title: "Inbox", style }),
  ...Object.fromEntries(
    (["start", "end", "top", "bottom"] as const).map((side) => [
      `Drawer at the ${side}`,
      (style: PrimitiveStyle): ReactElement =>
        createElement(Drawer, { defaultOpen: true, side, title: "Menu", style }, "Text"),
    ]),
  ),
};

/** Renders the element as the only item of a row, and hands over its outermost box. */
function withOutermostBox(element: ReactElement, inspect: (box: HTMLElement) => void): void {
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement("div", { "data-testid": "row", style: { display: "flex" } }, element),
    ),
  );
  try {
    // Some components announce changes in a hidden element next to them.
    const row = view.getByTestId("row");
    const boxes = listInside(row).filter(
      (child) => child.parentElement === row && child.style.position !== "absolute",
    );
    const [box] = boxes;
    assert.ok(box !== undefined);
    assert.equal(boxes.length, 1);
    inspect(box);
  } finally {
    view.unmount();
  }
}

function listInside(box: HTMLElement): readonly HTMLElement[] {
  return [...box.querySelectorAll<HTMLElement>("*")];
}

function readBorders(element: HTMLElement): readonly string[] {
  return ["top", "right", "bottom", "left"].map((side) =>
    element.style.getPropertyValue(`border-${side}-width`),
  );
}

await describe("layout styles", async () => {
  await it("place the whole component", () => {
    const style = { order: 7, marginTop: 5, alignSelf: "flex-end" } as const;
    for (const [name, render] of Object.entries({ ...NESTED, ...OTHERS })) {
      withOutermostBox(render(style), (box) => {
        const { order, marginTop, alignSelf } = box.style;
        assert.deepEqual([name, order, marginTop, alignSelf], [name, "7", "5px", "flex-end"]);
        // A margin further inside would enlarge the press area.
        const placed = listInside(box).filter(
          (element) => element.style.order === "7" || element.style.marginTop === "5px",
        );
        assert.equal(placed.length, 0, name);
      });
    }
  });

  await it("size the painted box of a component as well", () => {
    for (const [name, render] of Object.entries(NESTED)) {
      withOutermostBox(render({ width: 200, letterSpacing: "3px" }), (box) => {
        assert.equal(box.style.width, "200px", name);
        const painted = listInside(box).find((element) => element.style.letterSpacing === "3px");
        assert.ok(painted !== undefined, `${name} keeps the other styles`);
        for (let element = painted; element !== box;) {
          assert.ok(element.style.width === "100%" || element.tagName === "CODE", name);
          assert.ok(element.parentElement !== null);
          element = element.parentElement;
        }
      });
    }
  });

  await it("replace every side of a component that they name together", () => {
    for (const [name, render] of Object.entries(EDGED)) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", motion: { reducedMotion: "instant" } } },
          render({ borderWidth: 5 }),
        ),
      );
      try {
        const framed = [...globalThis.document.querySelectorAll<HTMLElement>("*")].filter(
          (element) => readBorders(element).includes("5px"),
        );
        assert.deepEqual(framed.map(readBorders), [["5px", "5px", "5px", "5px"]], name);
      } finally {
        view.unmount();
      }
    }
  });

  await it("set the distance between the steps of a timeline", () => {
    const items = [
      { id: "a", title: "Ordered" },
      { id: "b", title: "Shipped" },
    ];
    for (const orientation of ["horizontal", "vertical"] as const) {
      const element = createElement(Timeline, { items, orientation, style: { gap: 7 } });
      withOutermostBox(element, (box) => {
        const distances = ["gap", "row-gap", "column-gap"].map((name) =>
          box.style.getPropertyValue(name),
        );
        assert.deepEqual(distances, ["7px", "", ""], orientation);
      });
    }
  });
});
