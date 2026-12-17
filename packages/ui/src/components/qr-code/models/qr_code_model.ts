import { PresentationModel } from "@voloux/ui/core";

import { qrDefaultOptions } from "../constants/qr_default_options.js";
import { buildQrPaths } from "../utils/build_qr_paths.js";
import { countUtf8Bytes } from "../utils/count_utf8_bytes.js";
import { resolveQrErrorCorrection } from "../utils/resolve_qr_error_correction.js";

import type { QrCodeOptions } from "../types/qr_code_options.js";
import type { QrCodeState } from "../types/qr_code_state.js";

export class QrCodeModel extends PresentationModel<QrCodeState> {
  #lastOptionsKey = "";

  constructor(options?: QrCodeOptions) {
    const resolved: QrCodeOptions = options ?? {
      value: "",
      size: qrDefaultOptions.size,
      rounded: false,
      hasLogo: false,
      foregroundColor: qrDefaultOptions.foregroundColor,
      backgroundColor: qrDefaultOptions.backgroundColor,
      quietZone: qrDefaultOptions.quietZone,
    };
    super(QrCodeModel.#deriveState(resolved));
    this.#lastOptionsKey = QrCodeModel.#buildKey(resolved);
  }

  static #buildKey(options: QrCodeOptions): string {
    return [
      options.value,
      String(options.size),
      options.errorCorrection ?? "",
      String(options.rounded),
      String(options.hasLogo),
      options.foregroundColor,
      options.backgroundColor,
      String(options.quietZone),
      options.ariaLabel ?? "",
    ].join("\u0000");
  }

  static #deriveState(options: QrCodeOptions): QrCodeState {
    const safeSize = Math.max(64, Math.round(options.size));
    const requestedCorrection = options.errorCorrection ?? (options.hasLogo ? "H" : "M");
    const resolvedCorrection = resolveQrErrorCorrection(
      countUtf8Bytes(options.value),
      requestedCorrection,
    );
    const isOverCapacity = resolvedCorrection === null;
    const showLogo = options.hasLogo && !isOverCapacity;
    const paths =
      resolvedCorrection === null
        ? [
            {
              d: `M 0 0 L ${String(safeSize)} 0 L ${String(safeSize)} ${String(safeSize)} L 0 ${String(safeSize)} Z`,
              fill: options.backgroundColor,
            },
          ]
        : buildQrPaths({
            value: options.value,
            size: safeSize,
            errorCorrection: resolvedCorrection,
            rounded: options.rounded,
            foregroundColor: options.foregroundColor,
            backgroundColor: options.backgroundColor,
            quietZone: Math.max(0, Math.floor(options.quietZone)),
            clearCenter: options.hasLogo,
          });

    return {
      ready: true,
      value: options.value,
      safeSize,
      requestedCorrection,
      resolvedCorrection,
      isOverCapacity,
      showLogo,
      foregroundColor: options.foregroundColor,
      backgroundColor: options.backgroundColor,
      resolvedAriaLabel: options.ariaLabel ?? `QR code for ${options.value}`,
      paths,
    };
  }

  syncOptions(options: QrCodeOptions): void {
    const key = QrCodeModel.#buildKey(options);
    if (key === this.#lastOptionsKey) {
      return;
    }
    this.#lastOptionsKey = key;
    this.syncStateSilent(() => QrCodeModel.#deriveState(options));
  }
}
