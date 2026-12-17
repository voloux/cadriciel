import { BaseModel } from "../../mvc/models/base_model.js";

import type { LiveAnnouncerState } from "../types/live_announcer_state.js";

export class LiveAnnouncerModel extends BaseModel<LiveAnnouncerState> {
  static readonly DEDUP_WINDOW_MS = 150;
  #lastPoliteRaw = "";
  #lastPoliteAtMs = 0;
  #lastAssertiveRaw = "";
  #lastAssertiveAtMs = 0;
  #togglePolite = false;
  #toggleAssertive = false;

  constructor() {
    super({ politeMessage: "", assertiveMessage: "", sequence: 0 });
  }

  announce(
    rawMessage: string,
    politeness: "polite" | "assertive" = "polite",
    nowMs: number = Date.now(),
  ): boolean {
    const trimmed = rawMessage.trim();
    if (trimmed.length === 0) {
      return false;
    }

    if (politeness === "assertive") {
      if (
        trimmed === this.#lastAssertiveRaw &&
        nowMs - this.#lastAssertiveAtMs < LiveAnnouncerModel.DEDUP_WINDOW_MS
      ) {
        return false;
      }
      const needsToggle = trimmed === this.#lastAssertiveRaw;
      if (needsToggle) {
        this.#toggleAssertive = !this.#toggleAssertive;
      } else {
        this.#toggleAssertive = false;
      }
      this.#lastAssertiveRaw = trimmed;
      this.#lastAssertiveAtMs = nowMs;
      const rendered = this.#toggleAssertive ? `${trimmed}\u00A0` : trimmed;
      this.setState({
        ...this.getState(),
        assertiveMessage: rendered,
        sequence: this.getState().sequence + 1,
      });
      return true;
    }

    if (
      trimmed === this.#lastPoliteRaw &&
      nowMs - this.#lastPoliteAtMs < LiveAnnouncerModel.DEDUP_WINDOW_MS
    ) {
      return false;
    }
    const needsToggle = trimmed === this.#lastPoliteRaw;
    if (needsToggle) {
      this.#togglePolite = !this.#togglePolite;
    } else {
      this.#togglePolite = false;
    }
    this.#lastPoliteRaw = trimmed;
    this.#lastPoliteAtMs = nowMs;
    const rendered = this.#togglePolite ? `${trimmed}\u00A0` : trimmed;
    this.setState({
      ...this.getState(),
      politeMessage: rendered,
      sequence: this.getState().sequence + 1,
    });
    return true;
  }

  clear(): void {
    this.#lastPoliteRaw = "";
    this.#lastAssertiveRaw = "";
    this.setState({
      politeMessage: "",
      assertiveMessage: "",
      sequence: this.getState().sequence + 1,
    });
  }
}
