import { Fragment, useMemo, useRef, useState } from "react";

import { Box, TextPrimitive } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { CalendarLocaleFormatter } from "../../calendar/index.js";
import { dateYearRange } from "../constants/date_year_range.js";
import { resolveMonthLength } from "../utils/resolve_month_length.js";

import type { ReactElement } from "react";

import type { DatePickerSegmentedInputProps } from "../types/date_picker_segmented_input_props.js";
import type { DateSegment } from "../types/date_segment.js";

export function DatePickerSegmentedInput(props: DatePickerSegmentedInputProps): ReactElement {
  const { parts } = props;
  const segmentOrder = useMemo(
    () => CalendarLocaleFormatter.resolveDateSegmentOrder(props.locale),
    [props.locale],
  );
  const [focusedSegment, setFocusedSegment] = useState<DateSegment | null>(null);
  const segmentRefs = useRef<Partial<Record<DateSegment, unknown>>>({});

  const moveFocus = (segment: DateSegment, step: -1 | 1): void => {
    const next = segmentOrder[segmentOrder.indexOf(segment) + step];
    if (next !== undefined) {
      DomInteractionController.focusDomElement(segmentRefs.current[next]);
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
      onBlur={props.onBlur}
      onFocus={props.onFocus}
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
          valueMax = resolveMonthLength(parts);
          displayText = parts.day !== null ? String(parts.day).padStart(2, "0") : "DD";
          segLabel = "Day";
        } else {
          valueNow = parts.year ?? undefined;
          valueMin = dateYearRange.min;
          valueMax = dateYearRange.max;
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
                setFocusedSegment((prev) => (prev === segment ? null : prev));
              }}
              onFocus={() => {
                setFocusedSegment(segment);
              }}
              onKeyDown={(event) => {
                props.onSegmentKeyDown(segment, event, (step) => {
                  moveFocus(segment, step);
                });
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
