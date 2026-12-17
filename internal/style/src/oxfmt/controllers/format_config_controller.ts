import { defineConfig } from "oxfmt";

import { FormatConfigModel } from "../models/format_config_model.js";

import type { OxfmtConfig } from "oxfmt";

export class FormatConfigController {
  readonly #model: FormatConfigModel;

  constructor(overrides: Partial<OxfmtConfig> = {}) {
    this.#model = new FormatConfigModel(overrides);
  }

  static create(overrides: Partial<OxfmtConfig> = {}): OxfmtConfig {
    return new FormatConfigController(overrides).build();
  }

  build(): OxfmtConfig {
    return defineConfig(this.#model.merge());
  }
}
