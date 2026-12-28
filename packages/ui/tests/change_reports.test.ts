import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, cloneElement, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AudioPlayer,
  BottomSheet,
  Combobox,
  CurrencyInput,
  DataTable,
  DatePicker,
  DateRangePicker,
  DiffViewer,
  DurationPicker,
  ImageCropper,
  Lightbox,
  List,
  MapSurface,
  MarkdownInput,
  MultiSelect,
  NotificationCenter,
  NumberInput,
  Pagination,
  PhoneInput,
  PricingTable,
  RadioGroup,
  ScheduleView,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  SplitPane,
  Tabs,
  TimePicker,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

type Report = (value: unknown) => void;
type Action = () => void;

const OPTIONS = [
  { label: "Alpha", value: "a" },
  { label: "Beta", value: "b" },
];

/** Finds a part by the end of its test id, also in panels outside of the page. */
function part(id: string): HTMLElement {
  const testId = id === "" ? "t" : `t-${id}`;
  const found = globalThis.document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  const known = Array.from(
    globalThis.document.querySelectorAll<HTMLElement>("[data-testid]"),
    (element) => element.dataset["testid"],
  );
  assert.ok(found !== null, `There is no ${testId}, only ${known.join(", ")}`);
  return found;
}

function click(id: string): Action {
  return () => {
    const element = part(id);
    act(() => {
      element.click();
    });
  };
}

function press(id: string, key: string, options?: KeyboardEventInit): Action {
  return () => {
    const element = part(id);
    act(() => {
      element.focus();
    });
    act(() => {
      element.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, ...options }),
      );
    });
  };
}

/** Controls and something that changes them the first time only. */
const CONTROLS: ReadonlyArray<{
  readonly name: string;
  readonly draw: (report: Report) => ReactElement;
  readonly prepare?: Action;
  readonly actions: readonly Action[];
  /** How many changes there are, whether it is done once or twice. */
  readonly changes: number;
  /** Props that hold the control where it is, as an app does that turns every change down. */
  readonly held?: Readonly<Record<string, unknown>>;
}> = [
  {
    name: "RadioGroup",
    draw: (report) =>
      createElement(RadioGroup, { label: "L", onChange: report, options: OPTIONS, testId: "t" }),
    actions: [click("option-b")],
    changes: 1,
    held: { value: "a" },
  },
  {
    name: "SegmentedControl",
    draw: (report) =>
      createElement(SegmentedControl, {
        ariaLabel: "L",
        onChange: report,
        options: OPTIONS,
        testId: "t",
      }),
    actions: [click("option-b")],
    changes: 1,
    held: { value: "a" },
  },
  {
    name: "Tabs",
    draw: (report) =>
      createElement(Tabs, {
        items: OPTIONS.map((option) => ({ ...option, content: option.label })),
        onChange: report,
        testId: "t",
      }),
    actions: [click("tab-b")],
    changes: 1,
    held: { value: "a" },
  },
  {
    name: "Select",
    draw: (report) => createElement(Select, { onChange: report, options: OPTIONS, testId: "t" }),
    actions: [click("trigger"), click("option-b")],
    changes: 1,
    held: { value: "a" },
  },
  {
    name: "Combobox",
    draw: (report) => createElement(Combobox, { onChange: report, options: OPTIONS, testId: "t" }),
    actions: [click("toggle"), click("option-b")],
    changes: 1,
    held: { value: "a" },
  },
  {
    name: "MultiSelect, all options",
    draw: (report) =>
      createElement(MultiSelect, { onChange: report, options: OPTIONS, testId: "t" }),
    prepare: click("trigger"),
    actions: [click("select-all")],
    changes: 1,
    held: { value: [] },
  },
  {
    name: "MultiSelect, no option",
    draw: (report) =>
      createElement(MultiSelect, { onChange: report, options: OPTIONS, testId: "t" }),
    prepare: click("trigger"),
    actions: [click("clear")],
    changes: 0,
  },
  {
    name: "DatePicker",
    draw: (report) => createElement(DatePicker, { onChange: report, testId: "t" }),
    actions: [click("trigger"), click("today")],
    changes: 1,
    held: { value: "2026-01-01" },
  },
  {
    name: "DateRangePicker",
    draw: (report) => createElement(DateRangePicker, { onChange: report, testId: "t" }),
    actions: [click("preset-last-7-days")],
    changes: 1,
    held: { value: { start: null, end: null } },
  },
  {
    name: "TimePicker",
    draw: (report) =>
      createElement(TimePicker, { hours: 9, minutes: 0, onChange: report, testId: "t" }),
    actions: [press("minutes", "Home")],
    changes: 0,
  },
  {
    name: "DurationPicker",
    draw: (report) =>
      createElement(DurationPicker, { defaultTotalSeconds: 90, onChange: report, testId: "t" }),
    actions: [click("preset-5m")],
    changes: 1,
    held: { totalSeconds: 90 },
  },
  {
    name: "CurrencyInput, currency",
    draw: (report) =>
      createElement(CurrencyInput, {
        currencies: ["USD", "EUR"],
        onCurrencyChange: report,
        testId: "t",
      }),
    actions: [click("currency-EUR")],
    changes: 1,
    held: { currency: "USD" },
  },
  {
    name: "PhoneInput, country",
    draw: (report) => createElement(PhoneInput, { onCountryChange: report, testId: "t" }),
    actions: [click("country-trigger"), click("country-DE")],
    changes: 1,
    held: { countryCode: "US" },
  },
  {
    name: "NumberInput",
    draw: (report) => createElement(NumberInput, { max: 5, min: 0, onChange: report, testId: "t" }),
    actions: [press("", "End")],
    changes: 1,
    held: { value: 1 },
  },
  {
    name: "SearchInput",
    draw: (report) =>
      createElement(SearchInput, { onChange: report, recentQueries: ["Ada"], testId: "t" }),
    actions: [press("", "ArrowDown"), press("", "Enter")],
    changes: 1,
    held: { value: "" },
  },
  {
    name: "ScheduleView",
    draw: (report) =>
      createElement(ScheduleView, { events: [], onViewChange: report, testId: "t" }),
    actions: [click("view-agenda")],
    changes: 1,
    held: { view: "day" },
  },
  {
    name: "NotificationCenter",
    draw: (report) =>
      createElement(NotificationCenter, { items: [], onFilterChange: report, testId: "t" }),
    actions: [click("filter-unread")],
    changes: 1,
    held: { filter: "all" },
  },
  {
    name: "PricingTable",
    draw: (report) =>
      createElement(PricingTable, { onBillingCycleChange: report, testId: "t", tiers: [] }),
    actions: [click("cycle-annual")],
    changes: 1,
    held: { billingCycle: "monthly" },
  },
  {
    name: "DiffViewer",
    draw: (report) =>
      createElement(DiffViewer, { after: "b", before: "a", onModeChange: report, testId: "t" }),
    actions: [click("mode-split")],
    changes: 1,
    held: { mode: "unified" },
  },
  {
    name: "MarkdownInput",
    draw: (report) => createElement(MarkdownInput, { onModeChange: report, testId: "t" }),
    actions: [click("mode-preview")],
    changes: 1,
    held: { mode: "write" },
  },
  {
    name: "Pagination, page size",
    draw: (report) =>
      createElement(Pagination, {
        onPageSizeChange: report,
        page: 1,
        pageSize: 10,
        pageSizeOptions: [10, 20],
        testId: "t",
        totalPages: 3,
      }),
    actions: [click("page-size-10")],
    changes: 0,
  },
  {
    name: "SplitPane",
    draw: (report) =>
      createElement(SplitPane, {
        onRatioChange: report,
        primary: "A",
        secondary: "B",
        testId: "t",
      }),
    actions: [press("handle", "End")],
    changes: 1,
    held: { ratio: 0.5 },
  },
  {
    name: "Sidebar, width",
    draw: (report) =>
      createElement(Sidebar, { sections: [], onWidthChange: report, resizable: true, testId: "t" }),
    actions: [press("resize-handle", "End")],
    changes: 1,
  },
  {
    name: "MapSurface, zoom",
    draw: (report) =>
      createElement(MapSurface, {
        center: { lat: 1, lng: 2 },
        maxZoom: 15,
        minZoom: 14,
        onZoomChange: report,
        testId: "t",
      }),
    actions: [click("zoom-in")],
    changes: 1,
    held: { zoom: 14 },
  },
  {
    name: "MapSurface, center",
    draw: (report) =>
      createElement(MapSurface, {
        center: { lat: 1, lng: 2 },
        onCenterChange: report,
        onZoomChange: report,
        testId: "t",
      }),
    actions: [click("recenter")],
    changes: 0,
  },
  {
    name: "ImageCropper, zoom",
    draw: (report) =>
      createElement(ImageCropper, {
        alt: "",
        maxZoom: 1.05,
        onCropChange: report,
        src: "a.png",
        testId: "t",
      }),
    actions: [press("viewport", "+")],
    changes: 1,
    held: { zoom: 1 },
  },
  {
    name: "ImageCropper, reset",
    draw: (report) =>
      createElement(ImageCropper, { alt: "", onCropChange: report, src: "a.png", testId: "t" }),
    actions: [click("reset")],
    changes: 0,
  },
  {
    name: "VideoPlayer",
    draw: (report) =>
      createElement(VideoPlayer, {
        durationSec: 60,
        onTimeChange: report,
        src: "a.mp4",
        testId: "t",
      }),
    actions: [press("scrub", "End")],
    changes: 1,
  },
  {
    name: "AudioPlayer",
    draw: (report) =>
      createElement(AudioPlayer, {
        durationSec: 60,
        onSeek: report,
        src: "a.mp3",
        testId: "t",
        title: "A",
      }),
    actions: [press("waveform", "End")],
    changes: 1,
  },
  {
    name: "Lightbox",
    draw: (report) =>
      createElement(Lightbox, {
        defaultOpen: true,
        items: [
          { alt: "a", id: "1", src: "a.png" },
          { alt: "b", id: "2", src: "b.png" },
        ],
        onIndexChange: report,
        testId: "t",
      }),
    actions: [click("thumbnail-1")],
    changes: 1,
    held: { index: 0 },
  },
  {
    name: "BottomSheet",
    draw: (report) =>
      createElement(BottomSheet, {
        defaultOpen: true,
        detents: [0.3, 0.6],
        onDetentChange: report,
        testId: "t",
      }),
    actions: [press("handle", "ArrowUp")],
    changes: 1,
  },
  {
    name: "List",
    draw: (report) =>
      createElement(List<string>, {
        getItemKey: (item) => item,
        items: ["a", "b"],
        onSelectionChange: report,
        renderItem: (item) => item,
        selectionMode: "multiple",
        testId: "t",
      }),
    actions: [press("item-0", "a", { ctrlKey: true })],
    changes: 1,
    held: { selectedKeys: [] },
  },
  {
    name: "DataTable",
    draw: (report) =>
      createElement(DataTable<{ readonly id: string }>, {
        columns: [{ id: "id", header: "Id" }],
        getRowId: (row) => row.id,
        onSelectionChange: report,
        rows: [{ id: "1" }, { id: "2" }],
        selectable: true,
        testId: "t",
      }),
    actions: [press("cell-1-id", "a", { ctrlKey: true })],
    changes: 1,
    held: { selectedRowIds: [] },
  },
];

/** Does the same thing twice, and counts the reports after each time. */
function countReports(
  control: (typeof CONTROLS)[number],
  props: Readonly<Record<string, unknown>> = {},
): readonly number[] {
  const reports: unknown[] = [];
  const element = control.draw((value) => {
    reports.push(value);
  });
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, null, cloneElement(element, props)),
  );
  try {
    control.prepare?.();
    return ["once", "twice"].map(() => {
      for (const action of control.actions) {
        action();
      }
      return reports.length;
    });
  } finally {
    tree.unmount();
  }
}

await describe("Change callbacks", async () => {
  for (const control of CONTROLS) {
    const { changes, held, name } = control;
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`stay quiet when nothing changes: ${name}`, () => {
      assert.deepEqual(countReports(control), [changes, changes]);
    });

    if (held !== undefined) {
      // oxlint-disable-next-line no-await-in-loop -- the tests share one document
      await it(`tell of every attempt when the app keeps its value: ${name}`, () => {
        assert.deepEqual(countReports(control, held), [changes, changes * 2]);
      });
    }
  }
});
