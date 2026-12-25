import { Fragment, useMemo, useRef, useState } from "react";

import { LocaleNumberParser } from "@voloux/ui/core";
import { Box, TextPrimitive } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { CalendarLocaleFormatter, formatIsoDate, parseIsoDate } from "../../calendar/index.js";

import type { ReactElement } from "react";

import type { DatePickerSegmentedInputProps } from "../types/date_picker_segmented_input_props.js";

export function DatePickerSegmentedInput(props: DatePickerSegmentedInputProps): ReactElement {
  const segmentOrder = useMemo(
    () => CalendarLocaleFormatter.resolveDateSegmentOrder(props.locale),
    [props.locale],
  );
  const parsed = useMemo(() => parseIsoDate(props.value), [props.value]);
  const [draftParts, setDraftParts] = useState<{
    readonly year: number | null;
    readonly month: number | null;
    readonly day: number | null;
  } | null>(null);
  const [focusedSegment, setFocusedSegment] = useState<"month" | "day" | "year" | null>(null);
  const digitBufferRef = useRef<{ segment: "month" | "day" | "year" | null; text: string }>({
    segment: null,
    text: "",
  });
  const segmentRefs = useRef<Partial<Record<"month" | "day" | "year", unknown>>>({});

  const parts = draftParts ?? {
    year: parsed !== null ? parsed.year : null,
    month: parsed !== null ? parsed.month + 1 : null,
    day: parsed !== null ? parsed.day : null,
  };

  const updateParts = (next: {
    readonly year: number | null;
    readonly month: number | null;
    readonly day: number | null;
  }): void => {
    if (next.year !== null && next.month !== null && next.day !== null) {
      const clampedYear = Math.max(1900, Math.min(2199, next.year));
      const clampedMonth = Math.max(1, Math.min(12, next.month));
      const maxDay = new Date(Date.UTC(clampedYear, clampedMonth, 0)).getUTCDate();
      const clampedDay = Math.max(1, Math.min(maxDay, next.day));
      setDraftParts(null);
      props.onCommitDate(formatIsoDate(clampedYear, clampedMonth - 1, clampedDay));
      return;
    }
    setDraftParts(next);
    if (next.year === null && next.month === null && next.day === null) {
      props.onCommitDate(null);
    }
  };

  const focusAdjacent = (current: "month" | "day" | "year", delta: -1 | 1): void => {
    const idx = segmentOrder.indexOf(current);
    const nextSeg = segmentOrder[idx + delta];
    if (nextSeg !== undefined) {
      DomInteractionController.focusDomElement(segmentRefs.current[nextSeg]);
    }
  };

  const handleKeyDown = (
    segment: "month" | "day" | "year",
    event: { readonly key: string; readonly preventDefault: () => void },
  ): void => {
    if (props.disabled || props.readOnly) {
      return;
    }
    const { key } = event;
    if (key === "Escape") {
      if (props.onCloseRequest !== undefined) {
        event.preventDefault();
        props.onCloseRequest();
      }
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      event.preventDefault();
      const effectiveDelta: -1 | 1 = (key === "ArrowRight") === props.isRtl ? -1 : 1;
      focusAdjacent(segment, effectiveDelta);
      return;
    }
    if (key === "ArrowUp" || key === "ArrowDown") {
      event.preventDefault();
      digitBufferRef.current = { segment: null, text: "" };
      const step = key === "ArrowUp" ? 1 : -1;
      const fallbackYear = parts.year ?? 2026;
      const fallbackMonth = parts.month ?? 1;
      if (segment === "month") {
        const cur = parts.month ?? (step > 0 ? 0 : 13);
        const nextMonth = ((cur - 1 + step + 12) % 12) + 1;
        updateParts({ ...parts, month: nextMonth });
      } else if (segment === "day") {
        const maxDay = new Date(Date.UTC(fallbackYear, fallbackMonth, 0)).getUTCDate();
        const cur = parts.day ?? (step > 0 ? 0 : maxDay + 1);
        const nextDay = ((cur - 1 + step + maxDay) % maxDay) + 1;
        updateParts({ ...parts, day: nextDay });
      } else {
        const cur = parts.year ?? 2026;
        updateParts({ ...parts, year: Math.max(1900, Math.min(2199, cur + step)) });
      }
      return;
    }
    if (key === "Backspace" || key === "Delete") {
      event.preventDefault();
      digitBufferRef.current = { segment: null, text: "" };
      updateParts({ ...parts, [segment]: null });
      return;
    }
    const digit = LocaleNumberParser.normalizeUnicodeDigits(key);
    if (/^[0-9]$/.test(digit)) {
      event.preventDefault();
      const maxLen = segment === "year" ? 4 : 2;
      const prevBuf = digitBufferRef.current.segment === segment ? digitBufferRef.current.text : "";
      const nextText = (prevBuf + digit).slice(-maxLen);
      digitBufferRef.current = { segment, text: nextText };
      const numeric = Number.parseInt(nextText, 10);
      if (segment === "month") {
        const validMonth = Math.max(1, Math.min(12, numeric));
        updateParts({ ...parts, month: validMonth });
        if (nextText.length === 2 || numeric > 1) {
          digitBufferRef.current = { segment: null, text: "" };
          focusAdjacent(segment, 1);
        }
      } else if (segment === "day") {
        const maxDay = new Date(Date.UTC(parts.year ?? 2026, parts.month ?? 1, 0)).getUTCDate();
        const validDay = Math.max(1, Math.min(maxDay, numeric));
        updateParts({ ...parts, day: validDay });
        if (nextText.length === 2 || numeric > 3) {
          digitBufferRef.current = { segment: null, text: "" };
          focusAdjacent(segment, 1);
        }
      } else {
        updateParts({ ...parts, year: numeric });
        if (nextText.length === 4) {
          digitBufferRef.current = { segment: null, text: "" };
          focusAdjacent(segment, 1);
        }
      }
      return;
    }
    if (key === "Enter") {
      event.preventDefault();
      props.onOpenRequest?.();
    }
  };

  return (
    <Box
      ariaDescribedBy={props.ariaDescribedBy}
      ariaErrorMessage={props.ariaErrorMessage}
      ariaInvalid={props.ariaInvalid}
      ariaLabel={props.ariaLabel ?? "Date"}
      ariaRequired={props.ariaRequired}
      id={props.id}
      role="group"
      style={{
        display: "inline-flex",
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 2,
        fontFamily: props.fontFamily,
        fontSize: props.fontSize,
        fontVariantNumeric: "tabular-nums",
        minWidth: 0,
        ...props.style,
      }}
      testId={props.testId}
    >
      {segmentOrder.map((segment, index) => {
        const isFocused = focusedSegment === segment;
        let valueNow: number | undefined;
        let valueMin: number;
        let valueMax: number;
        let displayText: string;
        let segLabel: string;
        if (segment === "month") {
          valueNow = parts.month ?? undefined;
          valueMin = 1;
          valueMax = 12;
          displayText = parts.month !== null ? String(parts.month).padStart(2, "0") : "MM";
          segLabel = "Month";
        } else if (segment === "day") {
          valueNow = parts.day ?? undefined;
          valueMin = 1;
          valueMax = new Date(Date.UTC(parts.year ?? 2026, parts.month ?? 1, 0)).getUTCDate();
          displayText = parts.day !== null ? String(parts.day).padStart(2, "0") : "DD";
          segLabel = "Day";
        } else {
          valueNow = parts.year ?? undefined;
          valueMin = 1900;
          valueMax = 2199;
          displayText = parts.year !== null ? String(parts.year).padStart(4, "0") : "YYYY";
          segLabel = "Year";
        }

        const isPlaceholder = valueNow === undefined;
        let segTextColor = props.textColor;
        if (isFocused) {
          segTextColor = props.activeColor;
        } else if (isPlaceholder) {
          segTextColor = props.mutedColor;
        }

        return (
          <Fragment key={segment}>
            {index > 0 ? (
              <Box ariaHidden as="span" style={{ color: props.mutedColor, userSelect: "none" }}>
                <TextPrimitive as="span">/</TextPrimitive>
              </Box>
            ) : null}
            <Box
              ariaDisabled={props.disabled ? true : undefined}
              ariaLabel={segLabel}
              ariaValueMax={valueMax}
              ariaValueMin={valueMin}
              ariaValueNow={valueNow}
              onBlur={() => {
                digitBufferRef.current = { segment: null, text: "" };
                setFocusedSegment((prev) => (prev === segment ? null : prev));
                props.onFocusChange?.(false);
              }}
              onFocus={() => {
                setFocusedSegment(segment);
                props.onFocusChange?.(true);
              }}
              onKeyDown={(event) => {
                handleKeyDown(segment, event);
              }}
              ref={(node) => {
                segmentRefs.current[segment] = node;
              }}
              role="spinbutton"
              style={{
                paddingInline: 3,
                paddingBlock: 1,
                borderRadius: props.borderRadius,
                backgroundColor: isFocused ? props.activeBg : "transparent",
                color: segTextColor,
                outline: "none",
                cursor: props.disabled ? "not-allowed" : "text",
                userSelect: "none",
              }}
              tabIndex={props.disabled ? -1 : 0}
              testId={props.testId !== undefined ? `${props.testId}-segment-${segment}` : undefined}
            >
              <TextPrimitive as="span">{displayText}</TextPrimitive>
            </Box>
          </Fragment>
        );
      })}
    </Box>
  );
}
