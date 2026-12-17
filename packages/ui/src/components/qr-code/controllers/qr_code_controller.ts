import { PresentationController } from "@voloux/ui/core";

import { QrCodeModel } from "../models/qr_code_model.js";

import type { QrCodeOptions } from "../types/qr_code_options.js";
import type { QrCodeState } from "../types/qr_code_state.js";

export class QrCodeController extends PresentationController<QrCodeState, QrCodeModel> {
  constructor(modelOrOptions?: QrCodeModel | QrCodeOptions) {
    super(modelOrOptions instanceof QrCodeModel ? modelOrOptions : new QrCodeModel(modelOrOptions));
  }

  syncOptions(options: QrCodeOptions): void {
    this.model.syncOptions(options);
  }
}
