import { encodeQrMatrix } from "@voloux/ui/core";

import type { QrErrorCorrection } from "../types/qr-error-correction.js";

interface QrVectorPath {
  readonly d: string;
  readonly fill: string;
}

function resolveVersionForCorrection(valueLength: number, level: QrErrorCorrection): number {
  let baseVersion = 3;
  if (valueLength <= 17) {
    baseVersion = 1;
  } else if (valueLength <= 32) {
    baseVersion = 2;
  }
  if (level === "H") {
    return Math.min(4, baseVersion + 2);
  }
  if (level === "Q") {
    return Math.min(4, baseVersion + 1);
  }
  return baseVersion;
}

function roundNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function buildQrPaths(options: {
  readonly value: string;
  readonly size: number;
  readonly errorCorrection: QrErrorCorrection;
  readonly rounded: boolean;
  readonly foregroundColor: string;
  readonly backgroundColor: string;
  readonly quietZone: number;
  readonly clearCenter: boolean;
}): readonly QrVectorPath[] {
  const {
    value,
    size,
    errorCorrection,
    rounded,
    foregroundColor,
    backgroundColor,
    quietZone,
    clearCenter,
  } = options;

  const version = resolveVersionForCorrection(value.length, errorCorrection);
  const matrix = encodeQrMatrix(value, { version });
  const moduleCount = matrix.length;
  const totalCells = moduleCount + quietZone * 2;
  const cellSize = size / totalCells;

  const centerMin = Math.floor(moduleCount * 0.36);
  const centerMax = Math.ceil(moduleCount * 0.64);

  const bgPath: QrVectorPath = {
    d: `M 0 0 L ${roundNum(size)} 0 L ${roundNum(size)} ${roundNum(size)} L 0 ${roundNum(size)} Z`,
    fill: backgroundColor,
  };

  const segments: string[] = [];

  for (let row = 0; row < moduleCount; row += 1) {
    const rowData = matrix[row];
    if (rowData === undefined) {
      continue;
    }
    for (let col = 0; col < moduleCount; col += 1) {
      if (rowData[col] !== true) {
        continue;
      }
      if (
        clearCenter &&
        row >= centerMin &&
        row <= centerMax &&
        col >= centerMin &&
        col <= centerMax
      ) {
        continue;
      }
      const x = (col + quietZone) * cellSize;
      const y = (row + quietZone) * cellSize;
      if (rounded) {
        const r = cellSize * 0.44;
        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2;
        segments.push(
          `M ${roundNum(cx - r)} ${roundNum(cy)} A ${roundNum(r)} ${roundNum(r)} 0 1 0 ${roundNum(cx + r)} ${roundNum(cy)} A ${roundNum(r)} ${roundNum(r)} 0 1 0 ${roundNum(cx - r)} ${roundNum(cy)} Z`,
        );
      } else {
        segments.push(
          `M ${roundNum(x)} ${roundNum(y)} L ${roundNum(x + cellSize)} ${roundNum(y)} L ${roundNum(x + cellSize)} ${roundNum(y + cellSize)} L ${roundNum(x)} ${roundNum(y + cellSize)} Z`,
        );
      }
    }
  }

  const fgPath: QrVectorPath = { d: segments.join(" "), fill: foregroundColor };

  return [bgPath, fgPath];
}
