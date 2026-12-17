import { QrMatrixEncoder } from "@voloux/ui/core";

import type { QrErrorCorrection } from "../types/qr_error_correction.js";
import type { QrVectorPath } from "../types/qr_vector_path.js";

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

  const matrix = QrMatrixEncoder.encodeQrMatrix(value, { errorCorrection, quietZone: 0 });
  const moduleCount = matrix.length;
  const totalCells = moduleCount + quietZone * 2;
  const cellSize = size / totalCells;

  const centerMin = Math.floor(moduleCount * 0.36);
  const centerMax = Math.ceil(moduleCount * 0.64);
  const roundedSize = String(Math.round(size * 100) / 100);

  const bgPath: QrVectorPath = {
    d: `M 0 0 L ${roundedSize} 0 L ${roundedSize} ${roundedSize} L 0 ${roundedSize} Z`,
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
        const rStr = String(Math.round(r * 100) / 100);
        const cxMinusR = String(Math.round((cx - r) * 100) / 100);
        const cxPlusR = String(Math.round((cx + r) * 100) / 100);
        const cyStr = String(Math.round(cy * 100) / 100);
        segments.push(
          `M ${cxMinusR} ${cyStr} A ${rStr} ${rStr} 0 1 0 ${cxPlusR} ${cyStr} A ${rStr} ${rStr} 0 1 0 ${cxMinusR} ${cyStr} Z`,
        );
      } else {
        const xStr = String(Math.round(x * 100) / 100);
        const yStr = String(Math.round(y * 100) / 100);
        const x2Str = String(Math.round((x + cellSize) * 100) / 100);
        const y2Str = String(Math.round((y + cellSize) * 100) / 100);
        segments.push(
          `M ${xStr} ${yStr} L ${x2Str} ${yStr} L ${x2Str} ${y2Str} L ${xStr} ${y2Str} Z`,
        );
      }
    }
  }

  const fgPath: QrVectorPath = { d: segments.join(" "), fill: foregroundColor };

  return [bgPath, fgPath];
}
