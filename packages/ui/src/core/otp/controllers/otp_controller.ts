import { BaseController } from "../../mvc/index.js";
import { OtpModel } from "../models/otp_model.js";

import type { OtpChangeResult } from "../types/otp_change_result.js";
import type { OtpOptions } from "../types/otp_options.js";
import type { OtpState } from "../types/otp_state.js";

export class OtpController extends BaseController<OtpState, OtpModel> {
  constructor(modelOrOptions?: OtpModel | OtpOptions) {
    super(modelOrOptions instanceof OtpModel ? modelOrOptions : new OtpModel(modelOrOptions));
  }

  getCells(): readonly string[] {
    return this.model.getCells();
  }

  getValue(): string {
    return this.model.getValue();
  }

  getActiveIndex(): number {
    return this.model.getActiveIndex();
  }

  isComplete(): boolean {
    return this.model.isComplete();
  }

  setCell(index: number, rawInput: string): OtpChangeResult {
    return this.model.setCell(index, rawInput);
  }

  paste(rawText: string, startIndex?: number): OtpChangeResult {
    return this.model.paste(rawText, startIndex);
  }

  backspace(index: number): OtpChangeResult {
    return this.model.backspace(index);
  }

  clear(): void {
    this.model.clear();
  }
}
