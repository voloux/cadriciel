import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AccessibilityMapper,
  CalendarGridBuilder,
  ChartScaleEngine,
  CurrencyFormatter,
  DataTableController,
  DisclosureController,
  DurationFormatter,
  FloatingPositionController,
  FuzzyMatcher,
  GesturePhysicsController,
  InteractionController,
  LineDiffEngine,
  OtpController,
  PhoneFormatter,
  QrMatrixEncoder,
  RangeController,
  RovingFocusController,
  ScheduleOverlapSolver,
  SelectionController,
  StreamingBufferController,
  StrokeSmoother,
  ToastQueueController,
  TooltipGroupController,
  TreeController,
  TypeaheadController,
  UndoRedoController,
  ViewportWindowController,
} from "../dist/core/index.js";

await describe("@voloux/ui/core", async () => {
  await it("tracks interaction states, 8px drag slop, focus-visible, and hold milestones", () => {
    const machine = new InteractionController({ holdDurationMs: 1000 });
    assert.equal(machine.getState().visualState, "rest");

    machine.send({ type: "POINTER_ENTER", pointerType: "fine" });
    assert.equal(machine.getState().visualState, "hover");

    machine.send({ type: "POINTER_ENTER", pointerType: "coarse" });
    assert.equal(machine.getState().hovered, false);

    machine.send({ type: "POINTER_DOWN", pointerType: "fine", x: 10, y: 10 });
    assert.equal(machine.getState().visualState, "press");

    machine.send({ type: "HOLD_TICK", elapsedMs: 250 });
    assert.equal(machine.getState().holdMilestone, 25);
    machine.send({ type: "HOLD_TICK", elapsedMs: 500 });
    assert.equal(machine.getState().holdMilestone, 50);
    machine.send({ type: "HOLD_TICK", elapsedMs: 750 });
    assert.equal(machine.getState().holdMilestone, 75);
    machine.send({ type: "HOLD_TICK", elapsedMs: 1000 });
    assert.equal(machine.getState().holdMilestone, 100);
    assert.equal(machine.getState().holdConfirmed, true);

    machine.send({ type: "POINTER_DOWN", x: 0, y: 0 });
    machine.send({ type: "POINTER_MOVE", x: 10, y: 0 });
    assert.equal(machine.getState().pressed, false);
    assert.equal(machine.getState().pressCancelledByDrag, true);

    machine.send({ type: "FOCUS", visible: false });
    assert.equal(machine.getState().focused, true);
    assert.equal(machine.getState().visualState, "rest");

    machine.send({ type: "FOCUS", visible: true });
    assert.equal(machine.getState().visualState, "focus");

    machine.send({ type: "SET_DISABLED", value: true });
    assert.equal(machine.getState().visualState, "disabled");
  });

  await it("maps ARIA props to React Native accessibility and resolves logical directions", () => {
    const native = AccessibilityMapper.mapAriaToNativeAccessibility({
      role: "slider",
      "aria-label": "Volume",
      "aria-disabled": false,
      "aria-valuemin": 0,
      "aria-valuemax": 100,
      "aria-valuenow": 42,
    });
    assert.equal(native.accessibilityRole, "adjustable");
    assert.equal(native.accessibilityLabel, "Volume");
    assert.equal(native.accessibilityValue?.now, 42);

    assert.equal(GesturePhysicsController.resolveLogicalDirection("start", "ltr"), "left");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("end", "ltr"), "right");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("start", "rtl"), "right");
    assert.equal(GesturePhysicsController.resolveLogicalDirection("end", "rtl"), "left");
  });

  await it("navigates roving focus in 1D/2D grids skipping disabled indices", () => {
    const grid = new RovingFocusController({
      count: 9,
      orientation: "grid",
      columns: 3,
      disabledIndices: [1, 4],
    });
    assert.equal(grid.getActiveIndex(), 0);
    assert.equal(grid.move("ArrowRight"), 2);
    assert.equal(grid.move("ArrowDown"), 5);
    assert.equal(grid.move("End"), 8);
    assert.equal(grid.move("Home"), 0);
    assert.equal(grid.move("PageDown"), 5);
  });

  await it("matches typeahead buffers with 500ms timeout and checks safe triangle", () => {
    const typeahead = new TypeaheadController({
      items: ["Apple", "Apricot", "Banana", "Blueberry"],
    });
    assert.equal(typeahead.pushChar("a", 100), 0);
    assert.equal(typeahead.pushChar("p", 200), 0);
    assert.equal(typeahead.pushChar("r", 300), 1);
    assert.equal(typeahead.pushChar("b", 900), 2);

    const inside = GesturePhysicsController.isPointInSafeTriangle(
      { x: 5, y: 5 },
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 10 },
    );
    const outside = GesturePhysicsController.isPointInSafeTriangle(
      { x: 20, y: 20 },
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 5, y: 10 },
    );
    assert.equal(inside, true);
    assert.equal(outside, false);
  });

  await it("handles disclosure modes and nested modal stack recession scale", () => {
    const stack = new DisclosureController({ mode: "stack" });
    stack.open("m1");
    stack.open("m2");
    stack.open("m3");
    assert.equal(stack.getDepth("m3"), 0);
    assert.equal(stack.getDepth("m2"), 1);
    assert.equal(stack.getDepth("m1"), 2);
    assert.equal(stack.getRecessionScale("m3"), 1);
    assert.ok(Math.abs(stack.getRecessionScale("m2") - 0.96) < 0.0001);
    assert.ok(Math.abs(stack.getRecessionScale("m1") - 0.96 ** 2) < 0.0001);
  });

  await it("handles tri-state selection cascade and min/max bounds", () => {
    const selection = new SelectionController({
      items: ["group", "a", "b"],
      childrenByParent: { group: ["a", "b"] },
      minSelected: 1,
      maxSelected: 2,
      initialSelected: ["a"],
    });
    assert.equal(selection.getCheckState("group"), "indeterminate");
    selection.select("b");
    assert.equal(selection.getCheckState("group"), "checked");
    selection.deselect("group");
    assert.equal(selection.getSelectedIds().length, 1);
  });

  await it("handles dual-thumb range snapping, min-gap, crossover, panning, and tooltip merge", () => {
    const range = new RangeController({
      min: 0,
      max: 100,
      step: 5,
      minGap: 10,
      allowCrossover: true,
      initialValues: [20, 60],
    });
    assert.deepEqual(range.setThumbValue(0, 72), [60, 70]);
    assert.deepEqual(range.panTrack(50), [90, 100]);
    assert.equal(range.shouldMergeTooltips(200, 30), true);

    // A NaN input (pointer ratio against a zero-width track) must not poison the thumbs
    assert.deepEqual(range.setThumbValue(1, Number.NaN), [90, 100]);
    assert.deepEqual(range.panTrack(Number.NaN), [90, 100]);
    assert.deepEqual(range.setThumbValue(0, Number.POSITIVE_INFINITY), [90, 100]);
    assert.deepEqual(range.getPercentages(), [0.9, 1]);
    const single = new RangeController({ min: 10, max: 20, initialValues: [Number.NaN] });
    assert.deepEqual(single.getValues(), [10]);
    assert.deepEqual(single.setThumbValue(0, Number.NaN), [10]);
  });

  await it("formats currency minor units, normalizes E.164 phones, and manages OTP cells", () => {
    assert.equal(
      CurrencyFormatter.formatCurrencyMinorUnits({ minorUnits: 1299, currency: "USD" }),
      "$12.99",
    );
    const phone = PhoneFormatter.normalizePhoneE164("(415) 555-2671", "1");
    assert.equal(phone.valid, true);
    assert.equal(phone.e164, "+14155552671");

    const otp = new OtpController({ length: 6 });
    otp.paste("12-34 56");
    assert.equal(otp.getValue(), "123456");
    assert.equal(otp.isComplete(), true);
    otp.backspace(5);
    assert.equal(otp.getValue(), "12345");
    otp.backspace(5);
    assert.equal(otp.getValue(), "1234");

    // Single-cell replacement over a filled cell replaces only that cell and advances
    const otpReplace = new OtpController({ length: 6, initialValue: "123456" });
    const replaced = otpReplace.setCell(1, "29");
    assert.equal(replaced.value, "193456");
    assert.equal(replaced.activeIndex, 2);
    assert.deepEqual(otpReplace.getCells(), ["1", "9", "3", "4", "5", "6"]);

    // Middle deletion preserves sparse empty slot instead of shifting trailing digits left
    const midDeleted = otpReplace.backspace(2);
    assert.equal(midDeleted.value, "19 456");
    assert.equal(midDeleted.activeIndex, 2);
    assert.deepEqual(otpReplace.getCells(), ["1", "9", "", "4", "5", "6"]);
    assert.equal(otpReplace.isComplete(), false);

    // Re-hydrating from sparse value preserves the empty slot
    const rehydrated = new OtpController({ length: 6, initialValue: midDeleted.value });
    assert.deepEqual(rehydrated.getCells(), ["1", "9", "", "4", "5", "6"]);
    assert.equal(rehydrated.getValue(), "19 456");
    const refilled = rehydrated.setCell(2, "7");
    assert.equal(refilled.value, "197456");
    assert.equal(rehydrated.isComplete(), true);
  });

  await it("computes floating position with flip, shift, and arrow offset", () => {
    const pos = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 10, y: 760, width: 80, height: 32 },
      floating: { width: 200, height: 100 },
      viewport: { width: 1000, height: 800 },
      placement: "bottom-start",
      offset: 8,
      padding: 8,
    });
    assert.equal(pos.flipped, true);
    assert.equal(pos.placement, "top-start");
    assert.ok(pos.arrowX !== null && pos.arrowX >= 8);

    // Tall floating surface overflows bottom, but top has LESS space than bottom -> do not flip
    const noVerticalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 100, y: 120, width: 80, height: 40 },
      floating: { width: 200, height: 300 },
      viewport: { width: 1000, height: 400 },
      placement: "bottom",
      offset: 8,
      padding: 8,
    });
    assert.equal(noVerticalFlip.flipped, false);
    assert.equal(noVerticalFlip.placement, "bottom");

    // Wide floating surface overflows right, but left has LESS space than right -> do not flip
    const noHorizontalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 120, y: 100, width: 40, height: 40 },
      floating: { width: 320, height: 80 },
      viewport: { width: 400, height: 400 },
      placement: "right",
      offset: 8,
      padding: 8,
    });
    assert.equal(noHorizontalFlip.flipped, false);
    assert.equal(noHorizontalFlip.placement, "right");

    // Wide floating surface overflows right AND left has MORE space -> flip to left
    const horizontalFlip = FloatingPositionController.computeFloatingPosition({
      anchor: { x: 300, y: 100, width: 40, height: 40 },
      floating: { width: 200, height: 80 },
      viewport: { width: 400, height: 400 },
      placement: "right",
      offset: 8,
      padding: 8,
    });
    assert.equal(horizontalFlip.flipped, true);
    assert.equal(horizontalFlip.placement, "left");
  });

  await it("computes gesture physics helpers and tooltip warmup/cooldown", () => {
    assert.ok(GesturePhysicsController.projectSnapVelocity({ position: 0, velocity: 1000 }) > 0);
    const damped = GesturePhysicsController.computeRubberBandOffset({
      overscrollDistance: 100,
      dimension: 400,
    });
    assert.ok(damped > 0 && damped < 100);
    assert.equal(
      GesturePhysicsController.resolveDetentIndex({
        detents: [0, 300, 600],
        position: 260,
        velocity: 800,
      }),
      2,
    );
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: -90, velocity: -200 }), {
      committed: true,
      direction: "negative",
    });

    const tooltips = new TooltipGroupController();
    const first = tooltips.enter("t1", 0);
    assert.equal(first.openImmediately, false);
    assert.equal(first.delayMs, 400);
    tooltips.commitOpen("t1", 400);
    tooltips.leave("t1", 500);
    const handoff = tooltips.enter("t2", 650);
    assert.equal(handoff.openImmediately, true);
    assert.equal(handoff.delayMs, 0);
  });

  await it("builds calendar grids, accessible durations, and schedule overlap layouts", () => {
    const grid = CalendarGridBuilder.createCalendarGrid({
      year: 2026,
      month: 0,
      firstDayOfWeek: 1,
      rangeStart: "2026-01-15",
      rangeEnd: "2026-01-10",
    });
    assert.equal(grid.cells.length, 42);
    assert.equal(grid.normalizedRange.swapped, true);
    assert.equal(grid.normalizedRange.start, "2026-01-10");

    assert.equal(DurationFormatter.formatAccessibleDuration(3661), "1 hour, 1 minute, 1 second");

    const schedule = ScheduleOverlapSolver.partitionScheduleOverlaps([
      { id: "a", startMinutes: 60, endMinutes: 120 },
      { id: "b", startMinutes: 70, endMinutes: 130 },
      { id: "c", startMinutes: 180, endMinutes: 240 },
    ]);
    assert.equal(schedule.length, 3);
    const eventA = schedule.find((item) => item.id === "a");
    const eventB = schedule.find((item) => item.id === "b");
    assert.equal(eventA?.totalColumns, 2);
    assert.equal(eventB?.totalColumns, 2);
  });

  await it("handles virtual window, pagination, fuzzy search, data table, and tree", () => {
    const win = ViewportWindowController.createVirtualWindow({
      totalCount: 1000,
      itemHeight: 40,
      viewportHeight: 200,
      scrollTop: 400,
      overscan: 2,
    });
    assert.equal(win.startIndex, 8);
    assert.equal(win.totalHeight, 40_000);

    const pages = ViewportWindowController.createPaginationWindow({
      currentPage: 10,
      totalPages: 20,
    });
    assert.ok(pages.includes("ellipsis"));
    assert.equal(pages[0], 1);
    assert.equal(pages.at(-1), 20);

    const fuzzy = FuzzyMatcher.fuzzyFilterItems(
      ["Command Palette", "Card", "Calendar"],
      "cp",
      (s) => s,
    );
    const firstFuzzy = fuzzy.at(0);
    assert.equal(firstFuzzy?.item, "Command Palette");
    assert.ok(firstFuzzy.spans.length > 0);

    const table = new DataTableController({
      rows: [
        { id: "1", name: "Beta", score: 20 },
        { id: "2", name: "Alpha", score: 20 },
        { id: "3", name: "Gamma", score: 10 },
      ],
      columns: [
        { id: "name", header: "Name" },
        { id: "score", header: "Score" },
      ],
      getRowId: (row) => row.id,
    });
    table.toggleSort("score");
    table.toggleSort("name", true);
    assert.equal(table.getRows()[0]?.name, "Gamma");
    assert.equal(table.getRows()[1]?.name, "Alpha");
    assert.ok(table.exportCsv().startsWith("Name,Score\n"));

    const tree = new TreeController({
      nodes: [{ id: "root", children: [{ id: "child-1" }, { id: "child-2" }] }],
    });
    assert.equal(tree.getVisibleNodes().length, 1);
    tree.moveFocus("ArrowRight");
    assert.equal(tree.getVisibleNodes().length, 3);
    assert.equal(tree.moveFocus("ArrowDown"), "child-1");
  });

  await it("handles undo/redo, toast queue, streaming buffer, diff, QR, chart scales, and bezier", async () => {
    const history = new UndoRedoController({ initial: "v1" });
    history.push("v2");
    history.push("v3");
    assert.equal(history.undo(), "v2");
    assert.equal(history.redo(), "v3");

    const toasts = new ToastQueueController({ maxVisible: 3, defaultDurationMs: 3000 });
    toasts.enqueue({ title: "One" });
    toasts.enqueue({ title: "Two" });
    toasts.enqueue({ title: "Three" });
    toasts.enqueue({ title: "Four" });
    assert.equal(toasts.getVisibleToasts().length, 3);
    toasts.pause();
    toasts.advanceTime(5000);
    assert.equal(toasts.getVisibleToasts().length, 3);
    toasts.resume();
    await toasts.trackPromise(Promise.resolve("ok"), {
      loading: "Saving",
      success: "Saved",
      error: "Failed",
    });
    assert.equal(toasts.getVisibleToasts()[0]?.tone, "success");

    const stream = new StreamingBufferController({ defaultFlushSize: 5 });
    stream.append("Hello world");
    assert.equal(stream.flush(), "Hello");
    assert.equal(stream.flushAll(), "Hello world");

    const diff = LineDiffEngine.computeLineDiff(
      "a\nb\nc\nd\ne\nf\ng\nh\ni",
      "a\nb\nc\nd\nX\nf\ng\nh\ni",
      { contextLines: 1 },
    );
    assert.equal(diff.additions, 1);
    assert.equal(diff.deletions, 1);
    assert.ok(diff.lines.some((line) => line.type === "folded"));

    const qr1 = QrMatrixEncoder.encodeQrMatrix("https://voloux.dev");
    const qr2 = QrMatrixEncoder.encodeQrMatrix("https://voloux.dev");
    assert.deepEqual(qr1, qr2);
    assert.equal(qr1.length, qr1[0]?.length);
    // Default quietZone = 4: outer border is light, top-left finder starts at (4, 4)
    assert.equal(qr1[0]?.[0], false);
    assert.equal(qr1[4]?.[4], true);
    // "https://voloux.dev" is 18 UTF-8 bytes -> V2-M (25x25) + 8 quiet zone = 33x33
    assert.equal(qr1.length, 33);
    // Alignment pattern center for V2 (25x25) is at (18, 18) -> (22, 22) with quietZone 4
    assert.equal(qr1[22]?.[22], true);
    // Dark module is at (size - 8, 8) -> (17 + 4, 8 + 4) = (21, 12)
    assert.equal(qr1[21]?.[12], true);

    // Version 1 with quietZone 0 for short payload ("HELLO" = 5 bytes -> 21x21)
    const qrV1 = QrMatrixEncoder.encodeQrMatrix("HELLO", { errorCorrection: "L", quietZone: 0 });
    assert.equal(qrV1.length, 21);
    assert.equal(qrV1[0]?.[0], true);
    assert.equal(qrV1[6]?.[6], true);
    assert.equal(qrV1[7]?.[7], false);
    // Timing pattern alternates along row 6
    const timingRow = qrV1[6];
    assert.equal(timingRow[8], true);
    assert.equal(timingRow[9], false);
    assert.equal(timingRow[10], true);
    // Dark module at (13, 8)
    assert.equal(qrV1[13]?.[8], true);

    // Higher version auto-selected for longer UTF-8 payload
    const qrLong = QrMatrixEncoder.encodeQrMatrix("a".repeat(80), {
      errorCorrection: "M",
      quietZone: 0,
    });
    assert.equal(qrLong.length, 37); // V5-M holds up to 84 bytes -> 37x37
    // Different EC levels produce distinct matrices
    const qrH = QrMatrixEncoder.encodeQrMatrix("HELLO", { errorCorrection: "H", quietZone: 0 });
    assert.notDeepEqual(qrV1, qrH);

    const scale = ChartScaleEngine.computeChartScales({
      values: [12, 87],
      range: [0, 100],
      includeZero: true,
    });
    assert.equal(scale.domain[0], 0);
    assert.ok(scale.domain[1] >= 87);
    assert.equal(scale.mapValue(scale.domain[1]), 100);

    const path = StrokeSmoother.smoothBezierStroke([
      { x: 0, y: 0 },
      { x: 50, y: 20 },
      { x: 100, y: 0 },
    ]);
    assert.ok(path.startsWith("M 0 0 C "));
  });

  await it("computes pinch scale, axis lock, grid/point snapping, and edge autoscroll", () => {
    // computePinchScale: distance, midpoint, clamping, and focal-point invariance
    const pinch = GesturePhysicsController.computePinchScale({
      pointerA: { x: 0, y: 100 },
      pointerB: { x: 200, y: 100 },
      initialDistance: 100,
      initialScale: 1,
      minScale: 0.5,
      maxScale: 3,
      initialMidpoint: { x: 100, y: 100 },
      initialOffset: { x: 0, y: 0 },
    });
    assert.equal(pinch.distance, 200);
    assert.deepEqual(pinch.midpoint, { x: 100, y: 100 });
    assert.equal(pinch.scaleRatio, 2);
    assert.equal(pinch.scale, 2);
    assert.equal(pinch.offsetX, -100);
    assert.equal(pinch.offsetY, -100);

    const clampedPinch = GesturePhysicsController.computePinchScale({
      pointerA: { x: 0, y: 0 },
      pointerB: { x: 1000, y: 0 },
      initialDistance: 100,
      maxScale: 3,
    });
    assert.equal(clampedPinch.scale, 3);

    // resolveAxisLock: threshold, horizontal vs vertical, sticky lock
    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 3, dy: 2, activationDistancePx: 6 }),
      "none",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 8, dy: 2, activationDistancePx: 6 }),
      "horizontal",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({ dx: 2, dy: 10, activationDistancePx: 6 }),
      "vertical",
    );
    assert.equal(
      GesturePhysicsController.resolveAxisLock({
        dx: 1,
        dy: 20,
        activationDistancePx: 6,
        currentLock: "horizontal",
      }),
      "horizontal",
    );

    // snapToGrid: magnetic snapPoints precedence, grid snapping, and passthrough
    const snappedPoint = GesturePhysicsController.snapToGrid({
      value: 97,
      snapToGridPx: 10,
      snapPoints: [50, 100, 150],
      tolerancePx: 5,
    });
    assert.deepEqual(snappedPoint, { value: 100, snapped: true, snapTarget: 100 });

    const snappedGrid = GesturePhysicsController.snapToGrid({ value: 27, snapToGridPx: 8 });
    assert.deepEqual(snappedGrid, { value: 24, snapped: true, snapTarget: 24 });

    const unsnapped = GesturePhysicsController.snapToGrid({ value: 27, snapToGridPx: 0 });
    assert.deepEqual(unsnapped, { value: 27, snapped: false, snapTarget: null });

    // computeEdgeAutoscroll: interior 0, negative near start, positive near end
    assert.equal(
      GesturePhysicsController.computeEdgeAutoscroll({
        pointerPos: 250,
        containerStart: 0,
        containerEnd: 500,
        edgePx: 50,
      }),
      0,
    );
    const topScroll = GesturePhysicsController.computeEdgeAutoscroll({
      pointerPos: 0,
      containerStart: 0,
      containerEnd: 500,
      edgePx: 50,
      maxSpeedPxPerFrame: 20,
    });
    assert.equal(topScroll, -20);

    const bottomHalfScroll = GesturePhysicsController.computeEdgeAutoscroll({
      pointerPos: 475,
      containerStart: 0,
      containerEnd: 500,
      edgePx: 50,
      maxSpeedPxPerFrame: 20,
    });
    assert.equal(bottomHalfScroll, 5);
  });

  await it("keeps paging, grid columns, typeahead cycling, and collapsed-branch focus on reachable items", () => {
    // PageUp/PageDown onto a disabled boundary item must not wrap to the other end of the list
    const list = new RovingFocusController({
      count: 10,
      orientation: "vertical",
      disabledIndices: [0, 9],
      initialIndex: 3,
    });
    assert.equal(list.move("PageUp"), 1);
    list.setActiveIndex(6);
    assert.equal(list.move("PageDown"), 8);

    // Ragged grid (8 cells, 3 columns): vertical moves and wraps stay inside the column
    const ragged = new RovingFocusController({
      count: 8,
      orientation: "grid",
      columns: 3,
      initialIndex: 7,
    });
    assert.equal(ragged.move("ArrowDown"), 1);
    assert.equal(ragged.move("ArrowUp"), 7);
    ragged.setActiveIndex(5);
    assert.equal(ragged.move("ArrowDown"), 2);
    assert.equal(ragged.move("ArrowUp"), 5);

    // Pressing the same key repeatedly cycles through the items that start with it
    const cycle = new TypeaheadController({ items: ["Save", "Send", "Share", "Open"] });
    assert.equal(cycle.pushChar("s", 0), 0);
    assert.equal(cycle.pushChar("s", 100), 1);
    assert.equal(cycle.pushChar("s", 200), 2);
    assert.equal(cycle.pushChar("s", 300), 0);
    // A literal multi-character prefix still wins over cycling
    const literal = new TypeaheadController({ items: ["Apple", "Aardvark"] });
    assert.equal(literal.pushChar("a", 0), 0);
    assert.equal(literal.pushChar("a", 100), 1);

    // Collapsing a branch moves the active node off its now-hidden descendants
    const deepTree = new TreeController({
      nodes: [
        { id: "root", children: [{ id: "branch", children: [{ id: "leaf" }] }] },
        { id: "second" },
      ],
      initialExpandedIds: ["root", "branch"],
    });
    assert.equal(deepTree.moveFocus("ArrowDown"), "branch");
    assert.equal(deepTree.moveFocus("ArrowDown"), "leaf");
    deepTree.collapse("root");
    assert.equal(deepTree.getActiveId(), "root");
    assert.ok(deepTree.getVisibleNodes().some((node) => node.id === deepTree.getActiveId()));
    // Collapsing an unrelated branch leaves the active node alone
    deepTree.collapse("second");
    assert.equal(deepTree.getActiveId(), "root");
  });

  await it("keeps toast durations, optional history snapshots, surrogate pairs, and swipe direction intact", () => {
    // A text-only morph must not put a loading toast on the auto-dismiss timer
    const toasts = new ToastQueueController({ defaultDurationMs: 3000 });
    const loading = toasts.enqueue({ title: "Uploading 1/3", tone: "loading" });
    toasts.morph(loading.id, { title: "Uploading 2/3" });
    toasts.advanceTime(10_000);
    assert.equal(toasts.getVisibleToasts()[0]?.title, "Uploading 2/3");
    // ...while a tone change without a duration restarts on the default duration
    toasts.morph(loading.id, { title: "Uploaded", tone: "success" });
    toasts.advanceTime(3000);
    assert.equal(toasts.getVisibleToasts().length, 0);
    // ...and a text-only morph keeps a custom duration
    const custom = toasts.enqueue({ title: "Copied", durationMs: 10_000 });
    toasts.morph(custom.id, { description: "Link copied" });
    assert.equal(toasts.getVisibleToasts()[0]?.durationMs, 10_000);

    // undefined is a legitimate snapshot when T includes it
    const optional = new UndoRedoController<string | undefined>({ initial: undefined });
    optional.push("draft");
    assert.equal(optional.undo(), undefined);
    assert.equal(optional.canUndo(), false);
    assert.equal(optional.canRedo(), true);
    assert.equal(optional.redo(), "draft");
    optional.push(undefined);
    assert.equal(optional.undo(), "draft");
    assert.equal(optional.redo(), undefined);
    assert.equal(optional.canRedo(), false);

    // A flush boundary never splits a surrogate pair
    const emoji = new StreamingBufferController({ defaultFlushSize: 3 });
    emoji.append("ab\u{1F600}cd");
    assert.equal(emoji.flush(), "ab\u{1F600}");
    assert.equal(emoji.flush(), "ab\u{1F600}cd");

    // Dragged past the threshold, then flicked back: cancel, never commit the opposite way
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 120, velocity: -900 }), {
      committed: false,
      direction: "none",
    });
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 20, velocity: 900 }), {
      committed: true,
      direction: "positive",
    });
    assert.deepEqual(GesturePhysicsController.resolveSwipeCommit({ offset: 120, velocity: -100 }), {
      committed: true,
      direction: "positive",
    });

    // Minor-unit exponent defaults to the currency's own (JPY has none), explicit value wins
    assert.equal(
      CurrencyFormatter.formatCurrencyMinorUnits({ minorUnits: 500, currency: "JPY" }),
      "¥500",
    );
    assert.equal(
      CurrencyFormatter.formatCurrencyMinorUnits({
        minorUnits: 500,
        currency: "JPY",
        minorUnitExponent: 2,
      }),
      "¥5.00",
    );

    // scrollTop past the end (list shrank while scrolled) still yields the last page
    const tail = ViewportWindowController.createVirtualWindow({
      totalCount: 10,
      itemHeight: 40,
      viewportHeight: 200,
      scrollTop: 400,
      overscan: 0,
    });
    assert.equal(tail.startIndex, 5);
    assert.equal(tail.endIndex, 9);
    assert.equal(tail.items.length, 5);

    // CSV cells containing a bare carriage return are quoted
    const table = new DataTableController({
      rows: [{ id: "1", note: "line one\rline two" }],
      columns: [{ id: "note", header: "Note" }],
      getRowId: (row) => row.id,
    });
    assert.equal(table.exportCsv(), 'Note\n"line one\rline two"');
  });
});
