import { BaseController } from "../../mvc/controllers/base_controller.js";
import { LiveAnnouncerModel } from "../models/live_announcer_model.js";

import type { LiveAnnouncerState } from "../types/live_announcer_state.js";

export class LiveAnnouncerController extends BaseController<
  LiveAnnouncerState,
  LiveAnnouncerModel
> {
  static readonly #sharedModel = new LiveAnnouncerModel();
  static readonly #sharedController = new LiveAnnouncerController(
    LiveAnnouncerController.#sharedModel,
  );

  constructor(model: LiveAnnouncerModel = new LiveAnnouncerModel()) {
    super(model);
  }

  static getShared(): LiveAnnouncerController {
    return LiveAnnouncerController.#sharedController;
  }

  announce(
    message: string,
    politeness: "polite" | "assertive" = "polite",
    nowMs?: number,
  ): boolean {
    return this.model.announce(message, politeness, nowMs);
  }

  clear(): void {
    this.model.clear();
  }
}
