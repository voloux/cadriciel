import type { QrEncodeOptions } from "../types/qr_encode_options.js";
import type { QrErrorCorrectionLevel } from "../types/qr_error_correction_level.js";
import type { QrVersionSpec } from "../types/qr_version_spec.js";

export class QrMatrixEncoder {
  static readonly VERSION_SPECS: Readonly<
    Record<number, Readonly<Record<QrErrorCorrectionLevel, QrVersionSpec>>>
  > = {
    1: {
      L: {
        totalDataCodewords: 19,
        ecCodewordsPerBlock: 7,
        group1Blocks: 1,
        group1DataCodewords: 19,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 16,
        ecCodewordsPerBlock: 10,
        group1Blocks: 1,
        group1DataCodewords: 16,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 13,
        ecCodewordsPerBlock: 13,
        group1Blocks: 1,
        group1DataCodewords: 13,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      H: {
        totalDataCodewords: 9,
        ecCodewordsPerBlock: 17,
        group1Blocks: 1,
        group1DataCodewords: 9,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
    },
    2: {
      L: {
        totalDataCodewords: 34,
        ecCodewordsPerBlock: 10,
        group1Blocks: 1,
        group1DataCodewords: 34,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 28,
        ecCodewordsPerBlock: 16,
        group1Blocks: 1,
        group1DataCodewords: 28,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 22,
        ecCodewordsPerBlock: 22,
        group1Blocks: 1,
        group1DataCodewords: 22,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      H: {
        totalDataCodewords: 16,
        ecCodewordsPerBlock: 28,
        group1Blocks: 1,
        group1DataCodewords: 16,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
    },
    3: {
      L: {
        totalDataCodewords: 55,
        ecCodewordsPerBlock: 15,
        group1Blocks: 1,
        group1DataCodewords: 55,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 44,
        ecCodewordsPerBlock: 26,
        group1Blocks: 1,
        group1DataCodewords: 44,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 34,
        ecCodewordsPerBlock: 18,
        group1Blocks: 2,
        group1DataCodewords: 17,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      H: {
        totalDataCodewords: 26,
        ecCodewordsPerBlock: 22,
        group1Blocks: 2,
        group1DataCodewords: 13,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
    },
    4: {
      L: {
        totalDataCodewords: 80,
        ecCodewordsPerBlock: 20,
        group1Blocks: 1,
        group1DataCodewords: 80,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 64,
        ecCodewordsPerBlock: 18,
        group1Blocks: 2,
        group1DataCodewords: 32,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 48,
        ecCodewordsPerBlock: 26,
        group1Blocks: 2,
        group1DataCodewords: 24,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      H: {
        totalDataCodewords: 36,
        ecCodewordsPerBlock: 16,
        group1Blocks: 4,
        group1DataCodewords: 9,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
    },
    5: {
      L: {
        totalDataCodewords: 108,
        ecCodewordsPerBlock: 26,
        group1Blocks: 1,
        group1DataCodewords: 108,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 86,
        ecCodewordsPerBlock: 24,
        group1Blocks: 2,
        group1DataCodewords: 43,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 62,
        ecCodewordsPerBlock: 18,
        group1Blocks: 2,
        group1DataCodewords: 15,
        group2Blocks: 2,
        group2DataCodewords: 16,
      },
      H: {
        totalDataCodewords: 46,
        ecCodewordsPerBlock: 22,
        group1Blocks: 2,
        group1DataCodewords: 11,
        group2Blocks: 2,
        group2DataCodewords: 12,
      },
    },
    6: {
      L: {
        totalDataCodewords: 136,
        ecCodewordsPerBlock: 18,
        group1Blocks: 2,
        group1DataCodewords: 68,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      M: {
        totalDataCodewords: 108,
        ecCodewordsPerBlock: 16,
        group1Blocks: 4,
        group1DataCodewords: 27,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      Q: {
        totalDataCodewords: 76,
        ecCodewordsPerBlock: 24,
        group1Blocks: 4,
        group1DataCodewords: 19,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
      H: {
        totalDataCodewords: 60,
        ecCodewordsPerBlock: 28,
        group1Blocks: 4,
        group1DataCodewords: 15,
        group2Blocks: 0,
        group2DataCodewords: 0,
      },
    },
  };

  static readonly EC_FORMAT_BITS: Readonly<Record<QrErrorCorrectionLevel, number>> = {
    L: 1,
    M: 0,
    Q: 3,
    H: 2,
  };

  static readonly GF: { readonly exp: readonly number[]; readonly log: readonly number[] } =
    QrMatrixEncoder.#buildGfTables();

  static encodeQrMatrix(
    payload: string,
    options?: QrEncodeOptions,
  ): ReadonlyArray<readonly boolean[]> {
    const ecLevel: QrErrorCorrectionLevel = options?.errorCorrection ?? "M";
    const quietZone = Math.max(0, Math.floor(options?.quietZone ?? 4));
    const utf8Bytes = QrMatrixEncoder.#encodeUtf8(payload);

    const version = QrMatrixEncoder.#selectVersion(utf8Bytes.length, ecLevel, options?.version);
    const spec: QrVersionSpec = QrMatrixEncoder.VERSION_SPECS[version]?.[ecLevel] ?? {
      totalDataCodewords: 108,
      ecCodewordsPerBlock: 16,
      group1Blocks: 4,
      group1DataCodewords: 27,
      group2Blocks: 0,
      group2DataCodewords: 0,
    };
    const maxPayloadBytes = spec.totalDataCodewords - 2;
    const trimmedBytes = utf8Bytes.slice(0, maxPayloadBytes);

    const dataCodewords = QrMatrixEncoder.#encodeDataCodewords(
      trimmedBytes,
      spec.totalDataCodewords,
    );
    const bitStream = QrMatrixEncoder.#interleaveCodewords(dataCodewords, spec);

    const size = 17 + version * 4;
    const baseMatrix: boolean[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false),
    );
    const reserved: boolean[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false),
    );

    QrMatrixEncoder.#placeFinderPattern(baseMatrix, reserved, 0, 0);
    QrMatrixEncoder.#placeFinderPattern(baseMatrix, reserved, 0, size - 7);
    QrMatrixEncoder.#placeFinderPattern(baseMatrix, reserved, size - 7, 0);

    if (version >= 2) {
      QrMatrixEncoder.#placeAlignmentPattern(baseMatrix, reserved, size - 7, size - 7);
    }

    for (let i = 8; i < size - 8; i += 1) {
      const dark = i % 2 === 0;
      const timingRow = baseMatrix[6];
      const reservedTimingRow = reserved[6];
      if (timingRow !== undefined && reservedTimingRow !== undefined) {
        timingRow[i] = dark;
        reservedTimingRow[i] = true;
      }
      const colRow = baseMatrix[i];
      const reservedColRow = reserved[i];
      if (colRow !== undefined && reservedColRow !== undefined) {
        colRow[6] = dark;
        reservedColRow[6] = true;
      }
    }

    const darkModuleRow = baseMatrix[size - 8];
    const darkReservedRow = reserved[size - 8];
    if (darkModuleRow !== undefined && darkReservedRow !== undefined) {
      darkModuleRow[8] = true;
      darkReservedRow[8] = true;
    }

    QrMatrixEncoder.#reserveFormatAreas(reserved, size);

    let bitCursor = 0;
    let upward = true;
    let col = size - 1;
    while (col > 0) {
      if (col === 6) {
        col -= 1;
      }
      for (let step = 0; step < size; step += 1) {
        const row = upward ? size - 1 - step : step;
        for (let offset = 0; offset < 2; offset += 1) {
          const c = col - offset;
          if (c < 0) {
            continue;
          }
          const reservedRow = reserved[row];
          const matrixRow = baseMatrix[row];
          if (reservedRow !== undefined && matrixRow !== undefined && reservedRow[c] === false) {
            matrixRow[c] = bitStream[bitCursor] === true;
            bitCursor += 1;
          }
        }
      }
      col -= 2;
      upward = !upward;
    }

    let bestMatrix = baseMatrix;
    let bestPenalty = Number.POSITIVE_INFINITY;

    for (let maskIndex = 0; maskIndex < 8; maskIndex += 1) {
      const candidate: boolean[][] = baseMatrix.map((row, r) =>
        row.map((cell, c) => {
          if (reserved[r]?.[c] === true) {
            return cell;
          }
          return QrMatrixEncoder.#shouldMask(maskIndex, r, c) ? !cell : cell;
        }),
      );
      QrMatrixEncoder.#writeFormatBits(candidate, size, ecLevel, maskIndex);
      const penalty = QrMatrixEncoder.#evaluatePenalty(candidate);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestMatrix = candidate;
      }
    }

    if (quietZone === 0) {
      return bestMatrix;
    }

    const paddedSize = size + quietZone * 2;
    return Array.from({ length: paddedSize }, (_row, r) =>
      Array.from({ length: paddedSize }, (_col, c) => {
        const innerR = r - quietZone;
        const innerC = c - quietZone;
        if (innerR < 0 || innerR >= size || innerC < 0 || innerC >= size) {
          return false;
        }
        return bestMatrix[innerR]?.[innerC] === true;
      }),
    );
  }

  static #xorInt(a: number, b: number, bitCount: number): number {
    let result = 0;
    let weight = 1;
    let left = a;
    let right = b;
    for (let i = 0; i < bitCount; i += 1) {
      if (left % 2 !== right % 2) {
        result += weight;
      }
      left = Math.floor(left / 2);
      right = Math.floor(right / 2);
      weight *= 2;
    }
    return result;
  }

  static #getBit(value: number, bitIndex: number): boolean {
    return Math.floor(value / 2 ** bitIndex) % 2 === 1;
  }

  static #buildGfTables(): { readonly exp: readonly number[]; readonly log: readonly number[] } {
    const exp: number[] = Array.from({ length: 512 }, () => 0);
    const log: number[] = Array.from({ length: 256 }, () => 0);
    let x = 1;
    for (let i = 0; i < 255; i += 1) {
      exp[i] = x;
      log[x] = i;
      x *= 2;
      if (x >= 256) {
        x = QrMatrixEncoder.#xorInt(x, 285, 9);
      }
    }
    for (let i = 255; i < 512; i += 1) {
      exp[i] = exp[i - 255] ?? 0;
    }
    return { exp, log };
  }

  static #gfMultiply(a: number, b: number): number {
    if (a === 0 || b === 0) {
      return 0;
    }
    const logA = QrMatrixEncoder.GF.log[a] ?? 0;
    const logB = QrMatrixEncoder.GF.log[b] ?? 0;
    return QrMatrixEncoder.GF.exp[logA + logB] ?? 0;
  }

  static #buildGeneratorPolynomial(ecCount: number): readonly number[] {
    let poly: number[] = [1];
    for (let i = 0; i < ecCount; i += 1) {
      const next: number[] = Array.from({ length: poly.length + 1 }, () => 0);
      const root = QrMatrixEncoder.GF.exp[i] ?? 1;
      for (let j = 0; j < poly.length; j += 1) {
        const coeff = poly[j] ?? 0;
        next[j] = QrMatrixEncoder.#xorInt(next[j] ?? 0, coeff, 8);
        next[j + 1] = QrMatrixEncoder.#xorInt(
          next[j + 1] ?? 0,
          QrMatrixEncoder.#gfMultiply(coeff, root),
          8,
        );
      }
      poly = next;
    }
    return poly;
  }

  static #computeReedSolomonEc(data: readonly number[], ecCount: number): readonly number[] {
    const generator = QrMatrixEncoder.#buildGeneratorPolynomial(ecCount);
    const remainder: number[] = Array.from({ length: ecCount }, () => 0);
    for (const byte of data) {
      const factor = QrMatrixEncoder.#xorInt(byte, remainder[0] ?? 0, 8);
      remainder.shift();
      remainder.push(0);
      for (let j = 0; j < ecCount; j += 1) {
        const genCoeff = generator[j + 1] ?? 0;
        remainder[j] = QrMatrixEncoder.#xorInt(
          remainder[j] ?? 0,
          QrMatrixEncoder.#gfMultiply(genCoeff, factor),
          8,
        );
      }
    }
    return remainder;
  }

  static #pushBits(target: boolean[], value: number, bitCount: number): void {
    for (let bit = bitCount - 1; bit >= 0; bit -= 1) {
      target.push(QrMatrixEncoder.#getBit(value, bit));
    }
  }

  static #encodeDataCodewords(
    bytes: readonly number[],
    totalDataCodewords: number,
  ): readonly number[] {
    const bits: boolean[] = [];
    QrMatrixEncoder.#pushBits(bits, 4, 4);
    QrMatrixEncoder.#pushBits(bits, bytes.length, 8);
    for (const byte of bytes) {
      QrMatrixEncoder.#pushBits(bits, byte, 8);
    }

    const maxBits = totalDataCodewords * 8;
    const terminatorLength = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < terminatorLength; i += 1) {
      bits.push(false);
    }
    while (bits.length % 8 !== 0) {
      bits.push(false);
    }

    const codewords: number[] = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b += 1) {
        byte = byte * 2 + (bits[i + b] === true ? 1 : 0);
      }
      codewords.push(byte);
    }

    const padBytes = [236, 17];
    let padIndex = 0;
    while (codewords.length < totalDataCodewords) {
      codewords.push(padBytes[padIndex % 2] ?? 236);
      padIndex += 1;
    }
    return codewords;
  }

  static #interleaveCodewords(
    dataCodewords: readonly number[],
    spec: QrVersionSpec,
  ): readonly boolean[] {
    const dataBlocks: number[][] = [];
    const ecBlocks: Array<readonly number[]> = [];
    let offset = 0;

    for (let i = 0; i < spec.group1Blocks; i += 1) {
      const block = dataCodewords.slice(offset, offset + spec.group1DataCodewords);
      offset += spec.group1DataCodewords;
      dataBlocks.push([...block]);
      ecBlocks.push(QrMatrixEncoder.#computeReedSolomonEc(block, spec.ecCodewordsPerBlock));
    }
    for (let i = 0; i < spec.group2Blocks; i += 1) {
      const block = dataCodewords.slice(offset, offset + spec.group2DataCodewords);
      offset += spec.group2DataCodewords;
      dataBlocks.push([...block]);
      ecBlocks.push(QrMatrixEncoder.#computeReedSolomonEc(block, spec.ecCodewordsPerBlock));
    }

    const maxDataLength = Math.max(spec.group1DataCodewords, spec.group2DataCodewords);
    const finalBytes: number[] = [];

    for (let i = 0; i < maxDataLength; i += 1) {
      for (const block of dataBlocks) {
        const byte = block[i];
        if (byte !== undefined) {
          finalBytes.push(byte);
        }
      }
    }
    for (let i = 0; i < spec.ecCodewordsPerBlock; i += 1) {
      for (const ecBlock of ecBlocks) {
        const byte = ecBlock[i];
        if (byte !== undefined) {
          finalBytes.push(byte);
        }
      }
    }

    const bits: boolean[] = [];
    for (const byte of finalBytes) {
      QrMatrixEncoder.#pushBits(bits, byte, 8);
    }
    return bits;
  }

  static #placeFinderPattern(
    matrix: boolean[][],
    reserved: boolean[][],
    originRow: number,
    originCol: number,
  ): void {
    const size = matrix.length;
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const row = originRow + r;
        const col = originCol + c;
        if (row < 0 || row >= size || col < 0 || col >= size) {
          continue;
        }
        const inOuterBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isSeparator = r === -1 || r === 7 || c === -1 || c === 7;
        const isDark = !isSeparator && (inOuterBorder || inCenter);
        const targetRow = matrix[row];
        const reservedRow = reserved[row];
        if (targetRow !== undefined && reservedRow !== undefined) {
          targetRow[col] = isDark;
          reservedRow[col] = true;
        }
      }
    }
  }

  static #placeAlignmentPattern(
    matrix: boolean[][],
    reserved: boolean[][],
    centerRow: number,
    centerCol: number,
  ): void {
    for (let r = -2; r <= 2; r += 1) {
      for (let c = -2; c <= 2; c += 1) {
        const dist = Math.max(Math.abs(r), Math.abs(c));
        const targetRow = matrix[centerRow + r];
        const reservedRow = reserved[centerRow + r];
        if (targetRow !== undefined && reservedRow !== undefined) {
          targetRow[centerCol + c] = dist === 0 || dist === 2;
          reservedRow[centerCol + c] = true;
        }
      }
    }
  }

  static #reserveFormatAreas(reserved: boolean[][], size: number): void {
    for (let i = 0; i <= 8; i += 1) {
      const row8 = reserved[8];
      if (row8 !== undefined && i !== 6) {
        row8[i] = true;
      }
      const rowI = reserved[i];
      if (rowI !== undefined && i !== 6) {
        rowI[8] = true;
      }
    }
    for (let i = size - 8; i < size; i += 1) {
      const row8 = reserved[8];
      if (row8 !== undefined) {
        row8[i] = true;
      }
      const rowI = reserved[i];
      if (rowI !== undefined) {
        rowI[8] = true;
      }
    }
  }

  static #computeFormatBits(ecLevel: QrErrorCorrectionLevel, maskIndex: number): number {
    const data = QrMatrixEncoder.EC_FORMAT_BITS[ecLevel] * 8 + maskIndex;
    let rem = data * 1024;
    const generator = 1335;
    for (let bit = 14; bit >= 10; bit -= 1) {
      if (QrMatrixEncoder.#getBit(rem, bit)) {
        rem = QrMatrixEncoder.#xorInt(rem, generator * 2 ** (bit - 10), 15);
      }
    }
    return QrMatrixEncoder.#xorInt(data * 1024 + rem, 21_522, 15);
  }

  static #writeFormatBits(
    matrix: boolean[][],
    size: number,
    ecLevel: QrErrorCorrectionLevel,
    maskIndex: number,
  ): void {
    const format = QrMatrixEncoder.#computeFormatBits(ecLevel, maskIndex);
    const topLeftCoords: ReadonlyArray<readonly [number, number]> = [
      [8, 0],
      [8, 1],
      [8, 2],
      [8, 3],
      [8, 4],
      [8, 5],
      [8, 7],
      [8, 8],
      [7, 8],
      [5, 8],
      [4, 8],
      [3, 8],
      [2, 8],
      [1, 8],
      [0, 8],
    ];
    const splitCoords: ReadonlyArray<readonly [number, number]> = [
      [size - 1, 8],
      [size - 2, 8],
      [size - 3, 8],
      [size - 4, 8],
      [size - 5, 8],
      [size - 6, 8],
      [size - 7, 8],
      [8, size - 8],
      [8, size - 7],
      [8, size - 6],
      [8, size - 5],
      [8, size - 4],
      [8, size - 3],
      [8, size - 2],
      [8, size - 1],
    ];

    for (let i = 0; i < 15; i += 1) {
      const dark = QrMatrixEncoder.#getBit(format, 14 - i);
      const tl = topLeftCoords[i];
      if (tl !== undefined) {
        const row = matrix[tl[0]];
        if (row !== undefined) {
          row[tl[1]] = dark;
        }
      }
      const sp = splitCoords[i];
      if (sp !== undefined) {
        const row = matrix[sp[0]];
        if (row !== undefined) {
          row[sp[1]] = dark;
        }
      }
    }
  }

  static #shouldMask(maskIndex: number, row: number, col: number): boolean {
    switch (maskIndex) {
      case 0: {
        return (row + col) % 2 === 0;
      }
      case 1: {
        return row % 2 === 0;
      }
      case 2: {
        return col % 3 === 0;
      }
      case 3: {
        return (row + col) % 3 === 0;
      }
      case 4: {
        return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
      }
      case 5: {
        return ((row * col) % 2) + ((row * col) % 3) === 0;
      }
      case 6: {
        return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
      }
      default: {
        return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
      }
    }
  }

  static #matchesFinderLikePattern(line: readonly boolean[], start: number): boolean {
    const a = [true, false, true, true, true, false, true, false, false, false, false];
    const b = [false, false, false, false, true, false, true, true, true, false, true];
    let matchA = true;
    let matchB = true;
    for (let i = 0; i < 11; i += 1) {
      const val = line[start + i] === true;
      if (val !== a[i]) {
        matchA = false;
      }
      if (val !== b[i]) {
        matchB = false;
      }
    }
    return matchA || matchB;
  }

  static #evaluateLinePenalty(line: readonly boolean[]): number {
    let penalty = 0;
    let runColor = line[0] === true;
    let runLength = 1;
    for (let i = 1; i < line.length; i += 1) {
      const current = line[i] === true;
      if (current === runColor) {
        runLength += 1;
      } else {
        if (runLength >= 5) {
          penalty += 3 + (runLength - 5);
        }
        runColor = current;
        runLength = 1;
      }
    }
    if (runLength >= 5) {
      penalty += 3 + (runLength - 5);
    }
    for (let i = 0; i <= line.length - 11; i += 1) {
      if (QrMatrixEncoder.#matchesFinderLikePattern(line, i)) {
        penalty += 40;
      }
    }
    return penalty;
  }

  static #evaluatePenalty(matrix: ReadonlyArray<readonly boolean[]>): number {
    const size = matrix.length;
    let penalty = 0;
    let darkCount = 0;

    for (let r = 0; r < size; r += 1) {
      const row = matrix[r];
      if (row !== undefined) {
        penalty += QrMatrixEncoder.#evaluateLinePenalty(row);
        for (let c = 0; c < size; c += 1) {
          if (row[c] === true) {
            darkCount += 1;
          }
        }
      }
    }

    for (let c = 0; c < size; c += 1) {
      const col: boolean[] = [];
      for (let r = 0; r < size; r += 1) {
        col.push(matrix[r]?.[c] === true);
      }
      penalty += QrMatrixEncoder.#evaluateLinePenalty(col);
    }

    for (let r = 0; r < size - 1; r += 1) {
      const rowA = matrix[r];
      const rowB = matrix[r + 1];
      if (rowA === undefined || rowB === undefined) {
        continue;
      }
      for (let c = 0; c < size - 1; c += 1) {
        const v = rowA[c] === true;
        if (rowA[c + 1] === v && rowB[c] === v && rowB[c + 1] === v) {
          penalty += 3;
        }
      }
    }

    const percentDark = (darkCount * 100) / (size * size);
    const deviation = Math.floor(Math.abs(percentDark - 50) / 5);
    penalty += deviation * 10;

    return penalty;
  }

  static #selectVersion(
    byteLength: number,
    ecLevel: QrErrorCorrectionLevel,
    requestedVersion?: number,
  ): number {
    let minVersion = 6;
    for (let v = 1; v <= 6; v += 1) {
      const spec = QrMatrixEncoder.VERSION_SPECS[v]?.[ecLevel];
      if (spec !== undefined && byteLength <= spec.totalDataCodewords - 2) {
        minVersion = v;
        break;
      }
    }
    if (requestedVersion === undefined) {
      return minVersion;
    }
    const clamped = Math.max(1, Math.min(6, Math.floor(requestedVersion)));
    return Math.max(clamped, minVersion);
  }

  static #encodeUtf8(input: string): readonly number[] {
    const bytes: number[] = [];
    for (const ch of input) {
      const cp = ch.codePointAt(0);
      if (cp === undefined) {
        continue;
      }
      if (cp <= 127) {
        bytes.push(cp);
      } else if (cp <= 2047) {
        bytes.push(192 + Math.floor(cp / 64), 128 + (cp % 64));
      } else if (cp <= 65_535) {
        bytes.push(224 + Math.floor(cp / 4096), 128 + (Math.floor(cp / 64) % 64), 128 + (cp % 64));
      } else {
        bytes.push(
          240 + Math.floor(cp / 262_144),
          128 + (Math.floor(cp / 4096) % 64),
          128 + (Math.floor(cp / 64) % 64),
          128 + (cp % 64),
        );
      }
    }
    return bytes;
  }

  encodeQrMatrix(payload: string, options?: QrEncodeOptions): ReadonlyArray<readonly boolean[]> {
    return QrMatrixEncoder.encodeQrMatrix(payload, options);
  }
}
