import { computeChartScales } from "@voloux/ui/core";

import type { SparklineGeometry } from "../types/sparkline-geometry.js";

export function buildSparklinePath(
  data: readonly number[],
  width: number,
  height: number,
  padding = 4,
): SparklineGeometry {
  if (data.length === 0) {
    return { linePath: "", areaPath: "", points: [] };
  }

  const scale = computeChartScales({
    values: data,
    range: [height - padding, padding],
    tickCount: 3,
  });

  const usableWidth = Math.max(1, width - padding * 2);
  const stepX = data.length > 1 ? usableWidth / (data.length - 1) : 0;

  const points: Array<{
    readonly index: number;
    readonly x: number;
    readonly y: number;
    readonly value: number;
  }> = [];

  for (let i = 0; i < data.length; i += 1) {
    const rawValue = data[i];
    if (rawValue !== undefined) {
      const x =
        data.length === 1
          ? Math.round((width / 2) * 100) / 100
          : Math.round((padding + i * stepX) * 100) / 100;
      const y = Math.round(scale.mapValue(rawValue) * 100) / 100;
      points.push({ index: i, x, y, value: rawValue });
    }
  }

  if (points.length === 0) {
    return { linePath: "", areaPath: "", points: [] };
  }

  const segments: string[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (pt !== undefined) {
      const command = i === 0 ? "M" : "L";
      segments.push(`${command} ${String(pt.x)} ${String(pt.y)}`);
    }
  }

  const linePath = segments.join(" ");
  const firstPoint = points[0];
  const lastPoint = points.at(-1);
  const bottomY = Math.round((height - padding) * 100) / 100;
  const areaPath =
    firstPoint !== undefined && lastPoint !== undefined
      ? `${linePath} L ${String(lastPoint.x)} ${String(bottomY)} L ${String(firstPoint.x)} ${String(bottomY)} Z`
      : "";

  return { linePath, areaPath, points };
}
