import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AccessibilityMapper,
  CalendarGridBuilder,
  ChartScaleEngine,
  CurrencyFormatter,
  DurationFormatter,
  FuzzyMatcher,
  LineDiffEngine,
  LocaleNumberParser,
  PhoneFormatter,
  QrMatrixEncoder,
  ScheduleOverlapSolver,
  StrokeSmoother,
  UnicodeTextHelper,
  UrlSanitizer,
} from "../../../../dist/core/formatting/index.js";

await describe("@voloux/ui/core/formatting", async () => {
  await it("maps ARIA props to React Native accessibility", () => {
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

    // Native screen readers only stop at a view that says it is one element. A container must not
    // say so, or its content is out of reach.
    assert.equal(native.accessible, true);
    const meter = AccessibilityMapper.mapAriaToNativeAccessibility({ role: "meter" });
    assert.deepEqual([meter.accessible, meter.accessibilityRole], [true, "progressbar"]);
    for (const role of ["dialog", "group", "list", "toolbar", undefined]) {
      assert.equal(
        AccessibilityMapper.mapAriaToNativeAccessibility({ role }).accessible,
        undefined,
      );
    }
  });

  await it("formats currency minor units including zero-decimal currencies and normalizes E.164 phones", () => {
    assert.equal(
      CurrencyFormatter.formatCurrencyMinorUnits({ minorUnits: 1299, currency: "USD" }),
      "$12.99",
    );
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

    const phone = PhoneFormatter.normalizePhoneE164("(415) 555-2671", "1");
    assert.equal(phone.valid, true);
    assert.equal(phone.e164, "+14155552671");
    assert.equal(PhoneFormatter.normalizePhoneE164("91234 56789", "91").e164, "+919123456789");
    assert.equal(PhoneFormatter.normalizePhoneE164("020 7946 0958", "+44").e164, "+442079460958");
    assert.equal(PhoneFormatter.normalizePhoneE164("06 6982 1234", "39").e164, "+390669821234");
    assert.equal(PhoneFormatter.normalizePhoneE164("0044 20 7946 0958", "1").e164, "+442079460958");
    assert.deepEqual(PhoneFormatter.normalizePhoneE164("12", "44"), { valid: false, e164: null });
    assert.deepEqual(PhoneFormatter.normalizePhoneE164("   "), { valid: false, e164: null });
  });

  await it("builds calendar grids, accessible durations, schedule overlaps, and fuzzy search matches", () => {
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
    assert.equal(schedule.find((item) => item.id === "a")?.totalColumns, 2);
    assert.equal(schedule.find((item) => item.id === "b")?.totalColumns, 2);

    const fuzzy = FuzzyMatcher.fuzzyFilterItems(
      ["Command Palette", "Card", "Calendar"],
      "cp",
      (s) => s,
    );
    const firstFuzzy = fuzzy.at(0);
    assert.equal(firstFuzzy?.item, "Command Palette");
    assert.ok(firstFuzzy.spans.length > 0);
  });

  await it("computes line diffs, QR matrices, chart scales, and bezier strokes", () => {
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
    assert.equal(qr1[0]?.[0], false);
    assert.equal(qr1[4]?.[4], true);
    assert.equal(qr1.length, 33);
    assert.equal(qr1[22]?.[22], true);
    assert.equal(qr1[21]?.[12], true);

    const qrV1 = QrMatrixEncoder.encodeQrMatrix("HELLO", { errorCorrection: "L", quietZone: 0 });
    assert.equal(qrV1.length, 21);
    assert.equal(qrV1[0]?.[0], true);
    assert.equal(qrV1[6]?.[6], true);
    assert.equal(qrV1[7]?.[7], false);
    const timingRow = qrV1[6];
    assert.equal(timingRow[8], true);
    assert.equal(timingRow[9], false);
    assert.equal(timingRow[10], true);
    assert.equal(qrV1[13]?.[8], true);

    const qrLong = QrMatrixEncoder.encodeQrMatrix("a".repeat(80), {
      errorCorrection: "M",
      quietZone: 0,
    });
    assert.equal(qrLong.length, 37);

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
    const tiny = ChartScaleEngine.computeChartScales({ values: [0, 3e-7], range: [0, 9] });
    assert.deepEqual(tiny.ticks, [0, 1e-7, 2e-7, 3e-7]);

    const path = StrokeSmoother.smoothBezierStroke([
      { x: 0, y: 0 },
      { x: 50, y: 20 },
      { x: 100, y: 0 },
    ]);
    assert.ok(path.startsWith("M 0 0 C "));
  });

  await it("reads and writes numbers with the signs and digits of every language", () => {
    const { normalizeUnicodeDigits, parseNumber, formatNumber } = LocaleNumberParser;
    for (const numberingSystem of ["arab", "beng", "deva", "fullwide", "mymr", "nkoo", "thai"]) {
      const digits = new Intl.NumberFormat("en", { numberingSystem, useGrouping: false });
      assert.equal(normalizeUnicodeDigits(digits.format(9_876_543_210)), "9876543210");
    }
    for (const locale of ["en-US", "de-DE", "de-CH", "fr-FR", "sv-SE", "ar-EG", "fa-IR", "bn-BD"]) {
      for (const value of [-12_345.6, 1_234_567.89, 1234, 0.5]) {
        assert.equal(parseNumber(formatNumber(value, locale), locale), value, locale);
      }
    }
    assert.deepEqual(LocaleNumberParser.getLocaleSymbols("he-IL"), {
      decimal: ".",
      group: ",",
      minus: "-",
    });

    // A sign that groups thousands in a language is a decimal sign wherever it cannot do so.
    assert.equal(parseNumber("1.234", "de-DE"), 1234);
    assert.equal(parseNumber("1.5", "de-DE"), 1.5);
    assert.equal(parseNumber("1.234", "fr-FR"), 1.234);
    assert.equal(parseNumber("1,234", "en-US"), 1234);
    assert.equal(parseNumber("0,500", "en-US"), 0.5);
    assert.equal(parseNumber("1.234.567", "en-US"), 1_234_567);
    assert.equal(parseNumber("Rs. 1,250.50", "en-IN"), 1250.5);
    assert.equal(formatNumber(-0, "en-US"), "0");
  });

  await it("knows the smallest units of currencies, and shows codes that are none", () => {
    assert.equal(CurrencyFormatter.resolveMinorUnitExponent("USD"), 2);
    assert.equal(CurrencyFormatter.resolveMinorUnitExponent("JPY"), 0);
    assert.equal(CurrencyFormatter.resolveMinorUnitExponent("KWD"), 3);
    assert.equal(
      CurrencyFormatter.formatCurrencyMinorUnits({ minorUnits: 125_050, currency: "USDT" }),
      "1,250.50\u00A0USDT",
    );
  });

  await it("parses locale numbers, segments Unicode graphemes/words, and sanitizes URLs", () => {
    assert.equal(LocaleNumberParser.normalizeUnicodeDigits("١٢٣.٤٥"), "123.45");
    assert.equal(LocaleNumberParser.parseNumber("1.234,56", "de-DE"), 1234.56);
    assert.equal(LocaleNumberParser.parseNumber("($42.50)", "en-US"), -42.5);
    assert.equal(LocaleNumberParser.parseNumber("   ", "en-US"), null);
    assert.equal(LocaleNumberParser.formatNumber(Number.NaN, "en-US"), "");

    const familyEmoji = "👨‍👩‍👧‍👦";
    assert.equal(UnicodeTextHelper.countGraphemes(`${familyEmoji}a`), 2);
    assert.equal(UnicodeTextHelper.firstGrapheme(`${familyEmoji}a`), familyEmoji);
    assert.equal(UnicodeTextHelper.sliceGraphemes(`${familyEmoji}ab`, 0, 2), `${familyEmoji}a`);
    assert.equal(UnicodeTextHelper.countWords("Hello, world!"), 2);

    assert.equal(UrlSanitizer.sanitizeHref("https://voloux.dev/docs"), "https://voloux.dev/docs");
    assert.equal(UrlSanitizer.sanitizeHref("/relative/path"), "/relative/path");
    assert.equal(UrlSanitizer.sanitizeHref("java\tscript:alert(1)"), undefined);
    assert.equal(UrlSanitizer.sanitizeHref("data:text/html,<script>"), undefined);
    assert.equal(UrlSanitizer.isSafeHref("mailto:hi@voloux.dev"), true);
    assert.equal(UrlSanitizer.isSafeHref("vbscript:msgbox(1)"), false);
  });
});
