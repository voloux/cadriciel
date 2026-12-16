import { computeChartScales } from "@voloux/ui/core";

import type { ChartSeries } from "../types/chart-series.js";
import type { ChartType } from "../types/chart-type.js";

interface ChartVectorPath {
  readonly d: string;
  readonly fill?: string | undefined;
  readonly stroke?: string | undefined;
  readonly strokeWidth?: number | undefined;
  readonly strokeLinecap?: "butt" | "round" | "square" | undefined;
  readonly strokeLinejoin?: "miter" | "round" | "bevel" | undefined;
  readonly strokeDasharray?: string | number | undefined;
  readonly strokeDashoffset?: number | undefined;
  readonly opacity?: number | undefined;
  readonly transition?: string | undefined;
  readonly animation?: string | undefined;
  readonly transformOrigin?: string | undefined;
}

function roundCoord(n: number): string {
  return String(Math.round(n * 100) / 100);
}

interface PlotPoint {
  readonly x: number;
  readonly y: number;
}

function buildPolylineCommands(segment: readonly PlotPoint[]): string {
  const first = segment[0];
  if (first === undefined) {
    return "";
  }
  if (segment.length === 1) {
    // A zero-length subpath still paints its round caps, so a lone point stays visible.
    return `M ${roundCoord(first.x)} ${roundCoord(first.y)} L ${roundCoord(first.x)} ${roundCoord(first.y)}`;
  }
  return segment
    .map((point, idx) => `${idx === 0 ? "M" : "L"} ${roundCoord(point.x)} ${roundCoord(point.y)}`)
    .join(" ");
}

function buildCirclePath(cx: number, cy: number, r: number): string {
  return `M ${roundCoord(cx - r)} ${roundCoord(cy)} A ${roundCoord(r)} ${roundCoord(r)} 0 1 0 ${roundCoord(cx + r)} ${roundCoord(cy)} A ${roundCoord(r)} ${roundCoord(r)} 0 1 0 ${roundCoord(cx - r)} ${roundCoord(cy)} Z`;
}

function buildTopRoundedRectPath(
  x: number,
  top: number,
  width: number,
  bottom: number,
  radius: number,
): string {
  const height = Math.max(0, bottom - top);
  const r = Math.max(0, Math.min(radius, width / 2, height));
  if (r <= 0.1) {
    return `M ${roundCoord(x)} ${roundCoord(top)} L ${roundCoord(x + width)} ${roundCoord(top)} L ${roundCoord(x + width)} ${roundCoord(bottom)} L ${roundCoord(x)} ${roundCoord(bottom)} Z`;
  }
  return [
    `M ${roundCoord(x)} ${roundCoord(bottom)}`,
    `L ${roundCoord(x)} ${roundCoord(top + r)}`,
    `Q ${roundCoord(x)} ${roundCoord(top)} ${roundCoord(x + r)} ${roundCoord(top)}`,
    `L ${roundCoord(x + width - r)} ${roundCoord(top)}`,
    `Q ${roundCoord(x + width)} ${roundCoord(top)} ${roundCoord(x + width)} ${roundCoord(top + r)}`,
    `L ${roundCoord(x + width)} ${roundCoord(bottom)}`,
    "Z",
  ].join(" ");
}

function buildPieSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= Math.PI * 1.999) {
    return buildCirclePath(cx, cy, radius);
  }
  const x1 = cx + radius * Math.cos(startAngle);
  const y1 = cy + radius * Math.sin(startAngle);
  const x2 = cx + radius * Math.cos(endAngle);
  const y2 = cy + radius * Math.sin(endAngle);
  const largeArc = sweep > Math.PI ? 1 : 0;
  return `M ${roundCoord(cx)} ${roundCoord(cy)} L ${roundCoord(x1)} ${roundCoord(y1)} A ${roundCoord(radius)} ${roundCoord(radius)} 0 ${String(largeArc)} 1 ${roundCoord(x2)} ${roundCoord(y2)} Z`;
}

function buildDonutSlicePath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= Math.PI * 1.999) {
    const mid = startAngle + Math.PI;
    return [
      buildDonutSlicePath(cx, cy, outerRadius, innerRadius, startAngle, mid),
      buildDonutSlicePath(cx, cy, outerRadius, innerRadius, mid, startAngle + Math.PI * 1.998),
    ].join(" ");
  }
  const ox1 = cx + outerRadius * Math.cos(startAngle);
  const oy1 = cy + outerRadius * Math.sin(startAngle);
  const ox2 = cx + outerRadius * Math.cos(endAngle);
  const oy2 = cy + outerRadius * Math.sin(endAngle);
  const ix2 = cx + innerRadius * Math.cos(endAngle);
  const iy2 = cy + innerRadius * Math.sin(endAngle);
  const ix1 = cx + innerRadius * Math.cos(startAngle);
  const iy1 = cy + innerRadius * Math.sin(startAngle);
  const largeArc = sweep > Math.PI ? 1 : 0;
  return `M ${roundCoord(ox1)} ${roundCoord(oy1)} A ${roundCoord(outerRadius)} ${roundCoord(outerRadius)} 0 ${String(largeArc)} 1 ${roundCoord(ox2)} ${roundCoord(oy2)} L ${roundCoord(ix2)} ${roundCoord(iy2)} A ${roundCoord(innerRadius)} ${roundCoord(innerRadius)} 0 ${String(largeArc)} 0 ${roundCoord(ix1)} ${roundCoord(iy1)} Z`;
}

// Non-finite values (NaN from a failed parse, Infinity) count as empty pie slices; one of them
// would otherwise turn the total, and with it every slice, into NaN.
function sliceValue(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function buildChartPaths(options: {
  readonly type: ChartType;
  readonly series: readonly ChartSeries[];
  readonly palette: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly gridColor: string;
  readonly crosshairColor: string;
  readonly sliceSeparatorColor?: string | undefined;
  readonly activeIndex: number | null;
  readonly mounted?: boolean | undefined;
  readonly reducedMotion?: boolean | undefined;
}): readonly ChartVectorPath[] {
  const {
    type,
    series,
    palette,
    width,
    height,
    gridColor,
    crosshairColor,
    sliceSeparatorColor,
    activeIndex,
    mounted = true,
    reducedMotion = false,
  } = options;
  if (series.length === 0) {
    return [];
  }

  const paths: ChartVectorPath[] = [];

  const fallbackColor = palette[0] ?? "currentColor";
  const shouldAnimate = !reducedMotion;

  if (type === "pie" || type === "donut") {
    const firstSeries = series[0];
    if (firstSeries === undefined || firstSeries.data.length === 0) {
      return [];
    }
    const total = firstSeries.data.reduce((acc, pt) => acc + sliceValue(pt.value), 0);
    if (total <= 0) {
      return [];
    }
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.max(12, Math.min(width, height) * 0.4);
    const innerRadius = radius * 0.56;
    let angle = -Math.PI / 2;

    for (let i = 0; i < firstSeries.data.length; i += 1) {
      const pt = firstSeries.data[i];
      if (pt === undefined) {
        continue;
      }
      const share = sliceValue(pt.value) / total;
      const nextAngle = angle + share * Math.PI * 2;
      const color = palette[i % palette.length] ?? fallbackColor;
      if (share <= 0) {
        continue;
      }
      const arcLength = Math.max(1, Math.round((nextAngle - angle) * radius + radius * 2));
      const delayMs = i * 35;
      paths.push({
        d:
          type === "donut"
            ? buildDonutSlicePath(cx, cy, radius, innerRadius, angle, nextAngle)
            : buildPieSlicePath(cx, cy, radius, angle, nextAngle),
        fill: color,
        stroke: sliceSeparatorColor ?? color,
        strokeWidth: sliceSeparatorColor !== undefined ? 1.5 : 0.5,
        strokeLinejoin: "round",
        strokeDasharray: shouldAnimate ? arcLength : undefined,
        strokeDashoffset: shouldAnimate && !mounted ? arcLength : 0,
        opacity: activeIndex === null || activeIndex === i ? 1 : 0.45,
        transformOrigin: "center",
        animation: shouldAnimate
          ? `vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) ${String(delayMs)}ms both`
          : undefined,
        transition: shouldAnimate
          ? "stroke-dashoffset var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
          : undefined,
      });
      angle = nextAngle;
    }
    return paths;
  }

  const isSparkline = type === "sparkline";
  const padX = isSparkline ? 4 : 24;
  const padY = isSparkline ? 4 : 16;
  const plotLeft = padX;
  const plotRight = Math.max(plotLeft + 10, width - padX);
  const plotTop = padY;
  const plotBottom = Math.max(plotTop + 10, height - padY);
  const plotWidth = plotRight - plotLeft;

  const allValues: number[] = [];
  let maxPointCount = 0;
  for (const s of series) {
    if (s.data.length > maxPointCount) {
      maxPointCount = s.data.length;
    }
    for (const pt of s.data) {
      allValues.push(pt.value);
    }
  }

  if (maxPointCount === 0) {
    return [];
  }

  const yScale = computeChartScales({
    values: allValues,
    range: [plotBottom, plotTop],
    includeZero: type === "bar" || type === "area",
  });

  if (!isSparkline) {
    for (const tick of yScale.ticks) {
      const y = yScale.mapValue(tick);
      paths.push({
        d: `M ${roundCoord(plotLeft)} ${roundCoord(y)} L ${roundCoord(plotRight)} ${roundCoord(y)}`,
        stroke: gridColor,
        strokeWidth: 1,
        opacity: 0.5,
      });
    }
  }

  const stepX = maxPointCount > 1 ? plotWidth / (maxPointCount - 1) : plotWidth / 2;
  let scatterCrossX: number | null = null;

  if (type === "bar") {
    const groupWidth = plotWidth / maxPointCount;
    const barGap = 4;
    const barWidth = Math.max(
      4,
      (groupWidth - barGap * (series.length + 1)) / Math.max(1, series.length),
    );
    const baselineY = yScale.mapValue(Math.max(yScale.domain[0], 0));

    for (let sIdx = 0; sIdx < series.length; sIdx += 1) {
      const s = series[sIdx];
      if (s === undefined) {
        continue;
      }
      const color = s.color ?? palette[sIdx % palette.length] ?? fallbackColor;
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt === undefined || !Number.isFinite(pt.value)) {
          continue;
        }
        const x = plotLeft + i * groupWidth + barGap + sIdx * (barWidth + barGap);
        const y = yScale.mapValue(pt.value);
        const top = Math.min(y, baselineY);
        const bottom = Math.max(y, baselineY);
        const barDelayMs = (i * series.length + sIdx) * 30;
        paths.push({
          d: buildTopRoundedRectPath(x, top, barWidth, bottom, 4),
          fill: color,
          opacity: activeIndex === null || activeIndex === i ? 0.92 : 0.45,
          transformOrigin: "bottom center",
          animation: shouldAnimate
            ? `vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) ${String(barDelayMs)}ms both`
            : undefined,
          transition: shouldAnimate
            ? "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
            : undefined,
        });
      }
    }
  } else if (type === "scatter") {
    const xValues: number[] = [];
    for (const s of series) {
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt !== undefined) {
          xValues.push(pt.x ?? i);
        }
      }
    }
    const xScale = computeChartScales({ values: xValues, range: [plotLeft, plotRight] });

    if (activeIndex !== null) {
      const clampedIdx = Math.max(0, Math.min(maxPointCount - 1, activeIndex));
      for (const s of series) {
        const pt = s.data[clampedIdx];
        if (pt !== undefined) {
          scatterCrossX = xScale.mapValue(pt.x ?? clampedIdx);
          break;
        }
      }
    }

    for (let sIdx = 0; sIdx < series.length; sIdx += 1) {
      const s = series[sIdx];
      if (s === undefined) {
        continue;
      }
      const color = s.color ?? palette[sIdx % palette.length] ?? fallbackColor;
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt === undefined || !Number.isFinite(pt.value) || !Number.isFinite(pt.x ?? i)) {
          continue;
        }
        const cx = xScale.mapValue(pt.x ?? i);
        const cy = yScale.mapValue(pt.value);
        paths.push({
          d: buildCirclePath(cx, cy, activeIndex === i ? 5 : 3.5),
          fill: color,
          opacity: activeIndex === null || activeIndex === i ? 0.92 : 0.5,
        });
      }
    }
  } else {
    for (let sIdx = 0; sIdx < series.length; sIdx += 1) {
      const s = series[sIdx];
      if (s === undefined || s.data.length === 0) {
        continue;
      }
      const color = s.color ?? palette[sIdx % palette.length] ?? fallbackColor;
      // Split the series into runs of finite values: a NaN/Infinity point is a gap in the line,
      // not a coordinate (an "L NaN NaN" command invalidates the rest of the path).
      const segments: PlotPoint[][] = [];
      let currentSegment: PlotPoint[] | null = null;
      for (let i = 0; i < s.data.length; i += 1) {
        const pt = s.data[i];
        if (pt === undefined || !Number.isFinite(pt.value)) {
          currentSegment = null;
          continue;
        }
        const point: PlotPoint = {
          x: maxPointCount > 1 ? plotLeft + i * stepX : plotLeft + plotWidth / 2,
          y: yScale.mapValue(pt.value),
        };
        if (currentSegment === null) {
          currentSegment = [point];
          segments.push(currentSegment);
        } else {
          currentSegment.push(point);
        }
      }
      if (segments.length === 0) {
        continue;
      }

      let lineLength = 0;
      for (const segment of segments) {
        for (let i = 1; i < segment.length; i += 1) {
          const from = segment[i - 1];
          const to = segment[i];
          if (from !== undefined && to !== undefined) {
            lineLength += Math.hypot(to.x - from.x, to.y - from.y);
          }
        }
      }

      const lineD = segments.map((segment) => buildPolylineCommands(segment)).join(" ");
      const strokeLen = Math.max(1, Math.ceil(lineLength));
      if (type === "area") {
        const fillParts: string[] = [];
        const midBandParts: string[] = [];
        for (const segment of segments) {
          const first = segment[0];
          const last = segment.at(-1);
          if (first === undefined || last === undefined) {
            continue;
          }
          const segmentD = buildPolylineCommands(segment);
          fillParts.push(
            `${segmentD} L ${roundCoord(last.x)} ${roundCoord(plotBottom)} L ${roundCoord(first.x)} ${roundCoord(plotBottom)} Z`,
          );
          const midBandCommands = segment
            .toReversed()
            .map(
              (point) =>
                `L ${roundCoord(point.x)} ${roundCoord(point.y + (plotBottom - point.y) * 0.55)}`,
            );
          midBandParts.push(`${segmentD} ${midBandCommands.join(" ")} Z`);
        }
        paths.push(
          {
            d: fillParts.join(" "),
            fill: color,
            opacity: !shouldAnimate || mounted ? 0.09 : 0,
            transition: shouldAnimate
              ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)"
              : undefined,
          },
          {
            d: midBandParts.join(" "),
            fill: color,
            opacity: !shouldAnimate || mounted ? 0.16 : 0,
            transition: shouldAnimate
              ? "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter)"
              : undefined,
          },
        );
      }

      paths.push({
        d: lineD,
        stroke: color,
        strokeWidth: isSparkline ? 1.75 : 2,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        // A lone point has no length to draw in; dashing it would hide its caps.
        strokeDasharray: shouldAnimate && lineLength > 0 ? strokeLen : undefined,
        strokeDashoffset: shouldAnimate && !mounted && lineLength > 0 ? strokeLen : 0,
        transition: shouldAnimate
          ? "stroke-dashoffset var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
          : undefined,
      });
    }
  }

  if (activeIndex !== null && !isSparkline && maxPointCount > 0) {
    const clampedIdx = Math.max(0, Math.min(maxPointCount - 1, activeIndex));
    let crossX: number;
    if (type === "bar") {
      crossX = plotLeft + ((clampedIdx + 0.5) * plotWidth) / maxPointCount;
    } else if (type === "scatter" && scatterCrossX !== null) {
      crossX = scatterCrossX;
    } else {
      crossX = plotLeft + (maxPointCount > 1 ? clampedIdx * stepX : plotWidth / 2);
    }
    paths.push({
      d: `M ${roundCoord(crossX)} ${roundCoord(plotTop)} L ${roundCoord(crossX)} ${roundCoord(plotBottom)}`,
      stroke: crosshairColor,
      strokeWidth: 1,
      opacity: 0.7,
    });
  }

  return paths;
}
